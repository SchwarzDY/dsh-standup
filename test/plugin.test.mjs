import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const { apply, name, inject } = await import(new URL('../lib/index.js', import.meta.url).href)

function createMockContext({ withCommands = true } = {}) {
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
    get: (serviceName) => (serviceName === 'commands' && withCommands ? ctx.commands : undefined),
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
