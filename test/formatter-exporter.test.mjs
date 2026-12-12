import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const {
  createMockStandupResult,
  parseStandupArgs,
  renderStandupMarkdown,
  saveStandupMarkdown,
  copyToClipboard,
  executeExports,
  formatExportFooter,
} = await import(new URL('../lib/index.js', import.meta.url).href)

test('parseStandupArgs parses valid flags and quoted paths', () => {
  const res = parseStandupArgs('--days 3 --copy --save "reports/my brief.md" --demo stale')
  assert.equal(res.ok, true)
  assert.equal(res.value.days, 3)
  assert.equal(res.value.demo, 'stale')
  assert.equal(res.value.exportOptions.copy, true)
  assert.equal(res.value.exportOptions.save, true)
  assert.equal(res.value.exportOptions.savePath, 'reports/my brief.md')
})

test('parseStandupArgs rejects invalid --days and unknown flags', () => {
  assert.equal(parseStandupArgs('--days 0').ok, false)
  assert.equal(parseStandupArgs('--days abc').ok, false)
  assert.equal(parseStandupArgs('--demo unknown').ok, false)
  assert.equal(parseStandupArgs('--bogus').ok, false)
})

test('renderStandupMarkdown highlights freshness tags and warnings', () => {
  const result = createMockStandupResult('stale', { cwd: '/tmp/demo-project' })
  assert.match(result.markdown, /# 开工简报/)
  assert.match(result.markdown, /## 上次做到哪了/)
  assert.match(result.markdown, /## 尚未解决的问题/)
  assert.match(result.markdown, /\[可能已过期\]/)
  assert.match(result.markdown, /\[仍需处理\]/)
  assert.match(result.markdown, /## 现在先接什么/)
  assert.match(result.markdown, /## 原始出处/)
  assert.match(result.markdown, /⚠️/)

  // Verify standalone formatter matches embedded markdown
  const { markdown, ...rest } = result
  assert.equal(renderStandupMarkdown(rest), markdown)
})

test('saveStandupMarkdown creates parent directories and writes UTF-8 content', async () => {
  const tempRoot = await mkdtemp(join(tmpdir(), 'dsh-standup-test-'))
  try {
    const brief = createMockStandupResult('normal', { cwd: tempRoot })
    const saved = await saveStandupMarkdown(brief.markdown, {
      cwd: tempRoot,
      filePath: 'exports/today.md',
    })
    assert.equal(saved.ok, true)
    const content = await readFile(saved.filePath, 'utf8')
    assert.match(content, /上次做到哪了/)
    assert.ok(content.endsWith('\n'))
  } finally {
    await rm(tempRoot, { recursive: true, force: true })
  }
})

test('copyToClipboard uses UTF-8 PowerShell Set-Clipboard on win32 and degrades cleanly on error', async () => {
  const calls = []
  const okRes = await copyToClipboard('中文简报测试', {
    platform: 'win32',
    runCommand: async (command, args, input) => {
      calls.push({ command, args, input })
    },
  })
  assert.equal(okRes.ok, true)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].command, 'powershell.exe')
  assert.equal(calls[0].input, '中文简报测试')

  const failRes = await copyToClipboard('hello', {
    platform: 'linux',
    runCommand: async () => {
      throw new Error('clipboard binary missing')
    },
  })
  assert.equal(failRes.ok, false)
  assert.match(failRes.error, /clipboard binary missing/)
})

test('executeExports and formatExportFooter summarize both copy and save', async () => {
  const tempRoot = await mkdtemp(join(tmpdir(), 'dsh-standup-export-'))
  try {
    const outcome = await executeExports(
      '# 开工简报\n\n测试正文',
      { copy: true, save: true },
      {
        cwd: tempRoot,
        date: new Date('2026-12-12T09:00:00Z'),
        platform: 'darwin',
        runClipboardCommand: async () => {},
      },
    )
    assert.equal(outcome.copied?.ok, true)
    assert.equal(outcome.saved?.ok, true)
    assert.match(outcome.saved?.filePath ?? '', /standup-2026-12-12\.md$/)

    const footer = formatExportFooter(outcome)
    assert.match(footer, /剪贴板：已复制/)
    assert.match(footer, /文件导出：已保存至/)
  } finally {
    await rm(tempRoot, { recursive: true, force: true })
  }
})
