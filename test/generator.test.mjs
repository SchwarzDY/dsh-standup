import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { promisify } from 'node:util'
import { generateStandup, generateStandupFromData } from '../lib/generator/index.js'
import { MODEL_SUMMARY_TIMEOUT_MS } from '../lib/generator/model.js'
import { createStandupCommandDefinition } from '../lib/presentation/command.js'
import { renderStandupMarkdown } from '../lib/presentation/formatter.js'

const collectedAt = '2026-12-14T08:00:00.000Z'
const modelRoute = { provider: 'mock-provider', model: 'mock-model' }

function data(overrides = {}) {
  return {
    workspace: '/course/dsh-standup', isGitRepo: true, commits: [], uncommittedChanges: [],
    sessions: [], todos: [], warnings: [], collectedAt, ...overrides,
  }
}

function commit(shortHash, subject, filesChanged, date = '2026-12-14T06:00:00Z') {
  return { hash: shortHash.padEnd(40, '0'), shortHash, subject, date, filesChanged }
}

function contextWithModel(stream) {
  return { get: name => name === 'llm' ? { stream } : undefined }
}

test('daily Markdown groups completed work and grounds ongoing work and plans in the input', async () => {
  const input = data({
    commits: [
      commit('c000001', 'feat(report)!: add weekly output', ['src/report.ts']),
      commit('c000002', '修复超时后不回退的问题', ['src/model.ts']),
      commit('c000003', 'refactor: share the render path', ['src/report.ts']),
      commit('c000004', 'Explain setup', ['README.md', 'docs/install.txt']),
      commit('c000005', 'Cover the new format', ['test/report.test.mjs']),
      commit('c000006', 'Touch a mixed set of files', ['README.md', 'src/report.ts']),
    ],
    uncommittedChanges: [{ path: 'src/next.ts', status: 'modified' }],
    sessions: [{ sessionId: 'session-1', seq: 3, role: 'assistant', timestamp: collectedAt, excerpt: '正在验证空周报' }],
    todos: [
      'src/next.ts:8: // TODO(team): 加入示例',
      'src/next.ts:8: // TODO(team): 加入示例',
      'src/next.ts:10: /* FIXME: 修复排序 */',
      'src/next.ts:12: const token = "TODO: example"',
    ],
  })
  const result = await generateStandupFromData(input, { days: 1 })
  assert.equal(result.period, 'daily')
  assert.equal(result.sourceMode, 'fallback')
  assert.match(result.markdown, /^# 开发日报/m)
  assert.match(result.markdown, /^## 上次做到哪了（完成事项）\n- \*\*新功能\*\*：add weekly output/m)
  assert.match(result.markdown, /\*\*Bug 修复\*\*：修复超时/)
  assert.match(result.markdown, /\*\*重构\*\*：share the render path/)
  assert.match(result.markdown, /\*\*文档\*\*：Explain setup/)
  assert.match(result.markdown, /\*\*测试\*\*：Cover the new format/)
  assert.match(result.markdown, /\*\*其他\*\*：Touch a mixed set of files/)
  assert.match(result.markdown, /^## 进行中事项\n- 未提交修改：src\/next\.ts\n- 会话线索（待核对）：正在验证空周报/m)
  assert.match(result.markdown, /^## 现在先接什么（明日计划）\n1\. 加入示例（src\/next\.ts:8）\n2\. 修复排序（src\/next\.ts:10）/m)
  assert.equal(result.sections.nextSteps.length, 2)
  assert.equal(result.sections.openBlockers[0].status, 'active')
  assert.ok(result.sections.sources.some(source => source.ref === 'session-1#3'))
  assert.ok(result.sections.sources.some(source => source.ref === input.commits[0].hash))
  assert.equal(renderStandupMarkdown(result), result.markdown)
})

test('failure evidence distinguishes old, changed, and still unverified failures', async () => {
  const failure = (seq, timestamp, excerpt) => ({
    sessionId: 'session-2', seq, timestamp, excerpt, role: 'system', kind: 'tool-failure',
  })
  const input = data({
    commits: [
      commit('c000007', 'fix: update another config', ['old/src/config.ts'], '2026-12-14T07:30:00Z'),
      commit('c000008', 'fix: correct the build script', ['src/build.ts'], '2026-12-14T07:15:00Z'),
    ],
    sessions: [
      failure(1, '2026-12-12T22:00:00Z', '工具 test 失败：连接已断开'),
      failure(2, '2026-12-14T07:00:00Z', '工具 build 失败：(src/build.ts:3) 类型错误'),
      failure(3, '2026-12-14T07:10:00Z', '工具 lint 失败：src/config.ts 存在警告'),
    ],
  })
  const result = await generateStandupFromData(input, { days: 7 })
  const [current, changed, old] = result.sections.openBlockers
  assert.equal(current.status, 'needs-confirmation')
  assert.equal(changed.status, 'possibly-stale')
  assert.match(changed.evidence, /c000008/)
  assert.equal(old.status, 'possibly-stale')
  assert.match(result.markdown, /^# 开发周报/m)
  assert.match(result.markdown, /^## 现在先接什么（下周计划）/m)
  assert.match(result.markdown, /\[可能已过期\]/)
  assert.match(result.markdown, /\[待确认\]/)
})

test('DSH stream polishing adds one paragraph and preserves local evidence', async () => {
  const input = data({
    commits: [commit('c000009', 'feat: add export', ['src/export.ts'])],
    sessions: [{ sessionId: 'private-session', role: 'user', timestamp: collectedAt, excerpt: '仅本地会话内容' }],
    todos: ['src/export.ts:4: // TODO: 加入校验'],
  })
  const ctx = contextWithModel(async function* (request) {
    assert.equal(request.provider, modelRoute.provider)
    assert.equal(request.model, modelRoute.model)
    assert.deepEqual(JSON.parse(request.messages[0].content[0].text), ['feat: add export'])
    assert.equal(request.tools, undefined)
    yield { type: 'reasoning-delta', index: 0, text: '内部推理' }
    yield { type: 'text-delta', index: 1, text: '新增' }
    yield { type: 'text-delta', index: 1, text: '导出功能。' }
    yield { type: 'block-end', index: 1, block: { type: 'text', text: '新增导出功能。' } }
    yield { type: 'finish', reason: { kind: 'stop' } }
  })
  const result = await generateStandupFromData(input, { modelRoute }, ctx)
  assert.equal(result.sourceMode, 'live')
  assert.equal(result.sections.lastProgress[0], '模型摘要：新增导出功能。')
  assert.equal(result.sections.lastProgress.length, 2)
  assert.match(result.markdown, /加入校验/)
  assert.doesNotMatch(result.markdown, /内部推理/)
})

test('transport errors, terminal failures and empty model output have the same local fallback', async () => {
  const input = data({ commits: [commit('c000010', 'fix: recover after timeout', ['src/model.ts'])] })
  const baseline = await generateStandupFromData(input)
  const responses = [
    async function* () { throw new Error('network error') },
    async function* () {
      yield { type: 'text-delta', index: 0, text: '被截断的内容' }
      yield { type: 'finish', reason: { kind: 'error' } }
    },
    async function* () { yield { type: 'finish', reason: { kind: 'stop' } } },
  ]
  for (const stream of responses) {
    const result = await generateStandupFromData(input, { modelRoute }, contextWithModel(stream))
    assert.deepEqual(result, baseline)
    assert.match(result.markdown, /DSH 模型摘要不可用/)
  }
})

test('no-commit and non-Git reports skip the model and can still show session evidence', async () => {
  let calls = 0
  const ctx = contextWithModel(() => { calls++ })
  const empty = await generateStandupFromData(data(), { modelRoute }, ctx)
  assert.equal(empty.sourceMode, 'live')
  assert.match(empty.markdown, /未采集到 Git 提交/)
  assert.match(empty.markdown, /未采集到本工作区的 DSH 会话/)

  const nonGit = await generateStandupFromData(data({
    isGitRepo: false,
    sessions: [{ sessionId: 'session-3', role: 'user', timestamp: collectedAt, excerpt: '继续确认需求' }],
  }), { modelRoute }, ctx)
  assert.match(nonGit.markdown, /未检测到 Git 仓库/)
  assert.match(nonGit.markdown, /继续确认需求/)
  assert.equal(calls, 0)
})

test('caller cancellation propagates instead of returning an apparently successful fallback', async () => {
  const controller = new AbortController()
  const reason = new Error('cancel standup')
  const ctx = contextWithModel(async function* () {
    controller.abort(reason)
    yield { type: 'finish', reason: { kind: 'aborted' } }
  })
  const input = data({ commits: [commit('c000011', 'docs: update help', ['README.md'])] })
  await assert.rejects(generateStandupFromData(input, { modelRoute, signal: controller.signal }, ctx), error => error === reason)
})

test('a stalled model is aborted after the deadline and the report still renders', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let requestSignal
  const ctx = contextWithModel(async function* (request) {
    requestSignal = request.signal
    await new Promise(resolve => requestSignal.addEventListener('abort', resolve, { once: true }))
    yield { type: 'finish', reason: { kind: 'aborted' } }
  })
  const input = data({ commits: [commit('c000012', 'docs: describe fallback', ['README.md'])] })
  const pending = generateStandupFromData(input, { modelRoute }, ctx)
  assert.equal(requestSignal.aborted, false)
  t.mock.timers.tick(MODEL_SUMMARY_TIMEOUT_MS)
  const result = await pending
  assert.equal(requestSignal.aborted, true)
  assert.equal(result.sourceMode, 'fallback')
  assert.match(result.markdown, /describe fallback/)
})

test('/standup --days 1 and --days 7 use real Git windows and the invoking agent model', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'dsh-standup-generation-'))
  const exec = promisify(execFile)
  const git = (args, gitOptions = {}) => exec('git', ['-C', cwd, ...args], gitOptions)
  try {
    await git(['init', '-q'])
    const oldDate = new Date(Date.now() - 3 * 86_400_000).toISOString()
    const oldEnv = { ...process.env, GIT_AUTHOR_DATE: oldDate, GIT_COMMITTER_DATE: oldDate }
    const commitArgs = ['-c', 'user.name=Student', '-c', 'user.email=student@example.com', 'commit', '-qm']
    await git([...commitArgs, 'feat: weekly-only work', '--allow-empty'], { env: oldEnv })
    await git([...commitArgs, 'fix: daily work', '--allow-empty'])
    await writeFile(join(cwd, 'work.ts'), '// TODO: verify current work\n', 'utf8')

    const requests = []
    const ctx = contextWithModel(async function* (request) {
      requests.push(request)
      yield { type: 'text-delta', text: '近期有提交。', index: 0 }
      yield { type: 'finish', reason: { kind: 'stop' } }
    })
    const command = createStandupCommandDefinition({ generate: options => generateStandup(ctx, options) }, { cwd })
    const invoke = rawInput => command.handler({ rawInput, agent: { model: { current: () => modelRoute } } })
    const daily = await invoke('--days 1')
    const weekly = await invoke('--days 7')
    assert.equal(daily.kind, 'success')
    assert.equal(weekly.kind, 'success')
    assert.match(daily.text, /daily work/)
    assert.doesNotMatch(daily.text, /weekly-only work/)
    assert.match(weekly.text, /weekly-only work/)
    assert.match(weekly.text, /verify current work/)
    assert.equal(requests.length, 2)
    assert.equal(requests[0].model, modelRoute.model)
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('report adds fallback next-step suggestions, preserves snake_case paths, and deduplicates non-Git warnings', async () => {
  const input = data({
    isGitRepo: false,
    warnings: ['Git 仓库不可用：fatal: not a git repository', 'DSH sessionQuery 服务不可用，已跳过历史会话。'],
    uncommittedChanges: [{ path: 'src/user_auth.ts', status: 'modified' }],
    sessions: [
      {
        sessionId: 'session-4',
        seq: 1,
        role: 'system',
        kind: 'tool-failure',
        timestamp: collectedAt,
        excerpt: '工具 test 失败：_emphasis_ in src/user_auth.ts',
      },
    ],
  })
  const result = await generateStandupFromData(input)
  // Deduplicates collector's raw Git error while retaining clean notice and sessionQuery notice
  const gitWarnings = result.warnings.filter(w => w.includes('Git'))
  assert.equal(gitWarnings.length, 1)
  assert.ok(result.warnings.some(w => w.includes('sessionQuery')))
  // Preserves snake_case path readability while escaping standalone _emphasis_
  assert.match(result.markdown, /未提交修改：src\/user_auth\.ts/)
  assert.match(result.markdown, /\\_emphasis\\_/)
  // Generates clearly labeled fallback suggestions when no TODO comments exist
  assert.equal(result.sections.nextSteps.length, 2)
  assert.match(result.sections.nextSteps[0], /复验.*（建议）/)
  assert.match(result.sections.nextSteps[1], /未提交改动.*src\/user_auth\.ts.*（建议）/)
})
