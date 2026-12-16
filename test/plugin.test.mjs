import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import ToolsService from '@deepseek-ai/dsh-tools'
import CommandRuntime from '@deepseek-ai/dsh-commands'

const standupPlugin = await import(new URL('../lib/index.js', import.meta.url).href)
const { apply, name, inject, resolveWorkspaceCwd } = standupPlugin

function createMockContext({ withCommands = true, services = {} } = {}) {
  let registeredTool = null
  let registeredCommand = null

  const ctx = {
    tools: {
      register: (def) => {
        registeredTool = def
        return () => {
          registeredTool = null
        }
      },
    },
    commands: withCommands
      ? {
          register: (def) => {
            registeredCommand = def
            return () => {
              registeredCommand = null
            }
          },
        }
      : undefined,
    inject: (deps, cb) => {
      if (Array.isArray(deps) && deps.includes('commands') && withCommands) {
        cb(ctx)
      }
    },
    get: (serviceName) => {
      if (serviceName === 'commands') return withCommands ? ctx.commands : undefined
      return services[serviceName]
    },
  }

  return {
    ctx,
    getTool: () => registeredTool,
    getCommand: () => registeredCommand,
  }
}

test('plugin exports standard Cordis metadata', () => {
  assert.equal(name, 'dsh-standup')
  assert.deepEqual(inject, ['tools'])
})

test('apply registers both generate_standup tool and /standup slash command', async () => {
  const tempRoot = await mkdtemp(join(tmpdir(), 'dsh-standup-plugin-'))
  try {
    const { ctx, getTool, getCommand } = createMockContext({ withCommands: true })
    const clipboardCalls = []

    apply(ctx, {
      cwd: tempRoot,
      runClipboardCommand: async (_cmd, _args, input) => {
        clipboardCalls.push(input)
      },
    })

    const tool = getTool()
    const command = getCommand()
    assert.ok(tool, 'generate_standup tool should be registered')
    assert.equal(tool.name, 'generate_standup')
    assert.ok(command, '/standup command should be registered')
    assert.equal(command.name, 'standup')

    // 1. Test /standup --demo fallback --copy --save
    const cmdRes = await command.handler({
      commandId: 'cmd-1',
      agent: {},
      rawInput: ' --demo fallback --copy --save out/brief.md',
      attachments: [],
      signal: new AbortController().signal,
    })
    assert.equal(cmdRes.kind, 'success')
    assert.match(cmdRes.text, /本地降级/)
    assert.match(cmdRes.text, /剪贴板：已复制/)
    assert.match(cmdRes.text, /文件导出：已保存至/)
    assert.equal(clipboardCalls.length, 1)

    const savedFile = await readFile(join(tempRoot, 'out/brief.md'), 'utf8')
    assert.match(savedFile, /开工简报/)

    // 2. Test /standup --help
    const helpRes = await command.handler({
      commandId: 'cmd-2',
      agent: {},
      rawInput: ' --help',
      attachments: [],
      signal: new AbortController().signal,
    })
    assert.equal(helpRes.kind, 'success')
    assert.match(helpRes.text, /用法：/)

    // 3. Test generate_standup tool execution & render
    const toolOut = await tool.execute({ demo: 'empty' }, { signal: new AbortController().signal })
    const rendered = tool.output.render({}, toolOut).map((block) => block.text).join('')
    assert.match(rendered, /未检测到 Git 仓库/)
  } finally {
    await rm(tempRoot, { recursive: true, force: true })
  }
})

test('apply still loads cleanly in headless profiles without commands service', () => {
  const { ctx, getTool, getCommand } = createMockContext({ withCommands: false })
  apply(ctx)
  assert.ok(getTool(), 'tool should still register without commands service')
  assert.equal(getCommand(), null)
})

test('end-to-end C+D+E flow resolves workspace from agent.session.header.cwd for both command and tool', async () => {
  const repoDir = await mkdtemp(join(tmpdir(), 'dsh-standup-e2e-'))
  const git = (...args) => execFileSync('git', ['-C', repoDir, ...args], { stdio: 'ignore' })
  try {
    git('init')
    git('config', 'user.name', 'Student')
    git('config', 'user.email', 'student@example.test')
    await writeFile(join(repoDir, 'app_core.ts'), 'export const ready = true\n', 'utf8')
    git('add', 'app_core.ts')
    git('commit', '-m', 'feat(core): add initial app module')
    await writeFile(join(repoDir, 'app_core.ts'), 'export const ready = true\n// TODO: add retry test\n', 'utf8')

    const now = Date.now()
    const services = {
      sessionQuery: {
        async listSessions() {
          return [{ header: { id: 'sess-e2e', cwd: repoDir, createdAt: now - 60_000 } }]
        },
        async readSession() {
          return {
            events: [
              {
                type: 'user/message',
                seq: 1,
                time: now - 30_000,
                data: { source: { kind: 'user' }, content: [{ type: 'text', text: '正在联调 app_core.ts' }] },
              },
            ],
          }
        },
      },
      llm: {
        stream: async function* () {
          yield { type: 'text-delta', index: 0, text: '已完成核心模块初始化，待补充重试测试。' }
          yield { type: 'finish', reason: { kind: 'stop' } }
        },
      },
    }

    const clipboardCalls = []
    const { ctx, getTool, getCommand } = createMockContext({ withCommands: true, services })
    // Deliberately omit config.cwd so both command and tool must read agent.session.header.cwd
    apply(ctx, {
      runClipboardCommand: async (_cmd, _args, input) => {
        clipboardCalls.push(input)
      },
    })

    const fakeAgent = {
      session: { header: { cwd: repoDir } },
      model: { current: () => ({ provider: 'deepseek', model: 'deepseek-chat' }) },
    }
    assert.equal(resolveWorkspaceCwd(fakeAgent), repoDir)

    // 1. /standup command end-to-end
    const cmdRes = await getCommand().handler({
      commandId: 'cmd-e2e',
      agent: fakeAgent,
      rawInput: ' --copy --save e2e-brief.md',
      attachments: [],
      signal: new AbortController().signal,
    })
    assert.equal(cmdRes.kind, 'success')
    assert.match(cmdRes.text, /模型摘要：已完成核心模块初始化/)
    assert.match(cmdRes.text, /add initial app module/)
    assert.match(cmdRes.text, /未提交修改：app_core\.ts/)
    assert.match(cmdRes.text, /正在联调 app_core\.ts/)
    assert.match(cmdRes.text, /add retry test/)
    assert.equal(clipboardCalls.length, 1)

    const saved = await readFile(join(repoDir, 'e2e-brief.md'), 'utf8')
    assert.match(saved, /开工简报/)

    // 2. generate_standup tool end-to-end
    const toolOut = await getTool().execute(
      { days: 1 },
      { agent: fakeAgent, signal: new AbortController().signal },
    )
    const rendered = getTool().output.render({}, toolOut).map((block) => block.text).join('')
    assert.match(rendered, /开发日报/)
    assert.match(rendered, /模型摘要：已完成核心模块初始化/)
    assert.match(rendered, /add retry test/)
  } finally {
    await rm(repoDir, { recursive: true, force: true })
  }
})

test('real Cordis + ToolsService + CommandRuntime cleanly registers and unregisters on unload', async () => {
  const ctx = new Context()
  ctx.provide('systemPrompt')
  ctx.systemPrompt = { tools: () => () => {} }
  await ctx.plugin(ToolsService)
  await ctx.plugin(CommandRuntime)

  const fiber = await ctx.plugin(standupPlugin)
  const tools = ctx.get('tools')
  const commands = ctx.get('commands')
  const fakeAgent = { id: 'agent-lifecycle' }

  assert.ok(tools.get('generate_standup'), 'tool registered in real ToolsService')
  assert.ok(commands.find(fakeAgent, 'standup'), '/standup registered in real CommandRuntime')

  await fiber.dispose()
  assert.equal(tools.get('generate_standup'), undefined, 'tool unregistered on Cordis dispose')
  assert.equal(commands.find(fakeAgent, 'standup'), undefined, '/standup unregistered on Cordis dispose')

  // Verify hot-reload / re-enable succeeds cleanly without duplicate registration errors
  const reloaded = await ctx.plugin(standupPlugin)
  assert.ok(tools.get('generate_standup'), 'tool re-registered on reload')
  assert.ok(commands.find(fakeAgent, 'standup'), '/standup re-registered on reload')
  await reloaded.dispose()
})
