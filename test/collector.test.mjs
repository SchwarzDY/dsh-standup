import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { collectStandupData } from '../lib/collector/index.js'

function git(cwd, ...args) {
  execFileSync('git', ['-C', cwd, ...args], { stdio: 'ignore' })
}

test('collector returns real commits, untracked files and TODO evidence', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'standup-collector-'))
  try {
    git(cwd, 'init')
    git(cwd, 'config', 'user.name', 'Tester')
    git(cwd, 'config', 'user.email', 'test@example.test')
    await writeFile(join(cwd, 'done.txt'), 'done\n')
    git(cwd, 'add', 'done.txt')
    git(cwd, 'commit', '-m', 'finish data collection')
    await writeFile(join(cwd, 'next.txt'), '// TODO: verify session evidence\n')
    const data = await collectStandupData(undefined, { cwd, days: 1 })
    assert.equal(data.isGitRepo, true)
    assert.equal(data.commits.length, 1)
    assert.equal(data.commits[0].subject, 'finish data collection')
    assert.deepEqual(data.commits[0].filesChanged, ['done.txt'])
    assert.deepEqual(data.uncommittedChanges, [{ path: 'next.txt', status: 'untracked' }])
    assert.match(data.todos[0], /next\.txt:1:.*TODO/u)
    assert.match(data.warnings.join(' '), /sessionQuery/u)
  } finally { await rm(cwd, { recursive: true, force: true }) }
})

test('collector projects matching historical sessions with event provenance', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'standup-history-'))
  try {
    const now = Date.now()
    const query = {
      async listSessions() { return [
        { header: { id: 'same', cwd, createdAt: now - 100_000 } },
        { header: { id: 'other', cwd: join(cwd, 'other'), createdAt: now } },
      ] },
      async readSession() { return { events: [
        { type: 'user/message', seq: 1, time: now - 100_000, data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'older' }] } },
        { type: 'user/message', seq: 2, time: now, data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'continue work' }] } },
        { type: 'tool/call', seq: 3, time: now, data: { callId: 'c1', name: 'shell', arguments: '{"command":"false"}' } },
        { type: 'tool/result', seq: 4, time: now, data: { message: { toolCallId: 'c1', isError: true, content: [{ type: 'text', text: 'failed' }] } } },
      ] } },
    }
    const data = await collectStandupData({ get: () => query }, { cwd, days: 1 })
    assert.equal(data.isGitRepo, false)
    assert.deepEqual(data.sessions.map(s => s.seq), [4, 2, 1])
    assert.equal(data.sessions[0].kind, 'tool-failure')
    assert.match(data.sessions[0].excerpt, /shell/u)
    assert.equal(data.sessions[0].sessionId, 'same')
  } finally { await rm(cwd, { recursive: true, force: true }) }
})
