import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { CollectedCommit, CollectedFileChange } from '../types.ts'

const exec = promisify(execFile)
const MAX_COMMITS = 100
const MAX_TODO_FILES = 20
const MAX_FILE_BYTES = 128_000

async function runGit(cwd: string, args: string[], signal?: AbortSignal): Promise<string> {
  const { stdout } = await exec('git', ['-C', cwd, '-c', 'core.quotepath=false', ...args], {
    encoding: 'utf8', timeout: 10_000, maxBuffer: 8 * 1024 * 1024, signal,
  })
  return stdout.trimEnd()
}

async function hasHeadCommit(root: string, signal?: AbortSignal): Promise<boolean> {
  try {
    await runGit(root, ['rev-parse', '--verify', 'HEAD'], signal)
    return true
  } catch {
    return false
  }
}

function parseStatus(output: string): CollectedFileChange[] {
  const files: CollectedFileChange[] = []
  const rows = output.split('\0')
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    if (!row) continue
    const code = row.slice(0, 2)
    const name = row.slice(3)
    if (/[RC]/u.test(code)) i++ // -z appends the original path after a rename/copy
    const status = code === '??' ? 'untracked'
      : code.includes('D') ? 'deleted'
      : code.includes('R') ? 'renamed'
      : code.includes('A') ? 'added' : 'modified'
    files.push({ path: name, status })
  }
  return files
}

async function collectTodos(root: string, changes: CollectedFileChange[]): Promise<string[]> {
  const todos: string[] = []
  for (const change of changes.slice(0, MAX_TODO_FILES)) {
    if (change.status === 'deleted') continue
    const file = path.resolve(root, change.path)
    if (!file.startsWith(root + path.sep)) continue
    try {
      const data = await readFile(file)
      if (data.length > MAX_FILE_BYTES || data.includes(0)) continue
      const lines = data.toString('utf8').split(/\r?\n/u)
      for (let i = 0; i < lines.length; i++) {
        if (/\b(?:TODO|FIXME)\b/u.test(lines[i])) todos.push(`${change.path}:${i + 1}: ${lines[i].trim().slice(0, 160)}`)
        if (todos.length >= 20) return todos
      }
    } catch { /* Deleted or unreadable files are not evidence. */ }
  }
  return todos
}

export interface GitCollection {
  root?: string
  isGitRepo: boolean
  branch?: string
  commits: CollectedCommit[]
  uncommittedChanges: CollectedFileChange[]
  todos: string[]
  warnings: string[]
}

/** Git CLI is the only Git dependency; every command is read-only. */
export async function collectGit(cwd: string, from: number, signal?: AbortSignal): Promise<GitCollection> {
  const result: GitCollection = { isGitRepo: false, commits: [], uncommittedChanges: [], todos: [], warnings: [] }
  let root: string
  try {
    root = path.resolve(await runGit(cwd, ['rev-parse', '--show-toplevel'], signal))
    result.root = root
    result.isGitRepo = true
  } catch (error) {
    result.warnings.push(`Git 仓库不可用：${String(error instanceof Error ? error.message : error)}`)
    return result
  }
  try {
    result.branch = (await runGit(root, ['branch', '--show-current'], signal)) || undefined
  } catch (error) {
    result.warnings.push(`Git 分支读取失败：${String(error instanceof Error ? error.message : error)}`)
  }
  try {
    if (await hasHeadCommit(root, signal)) {
      const ids = (await runGit(root, [
        'log', '--no-merges', `--since=${new Date(from - 1000).toISOString()}`,
        '--format=%H', `--max-count=${MAX_COMMITS + 1}`,
      ], signal)).split(/\r?\n/u).filter(Boolean)
      if (ids.length > MAX_COMMITS) result.warnings.push(`仅采集最近 ${MAX_COMMITS} 条提交。`)
      for (const hash of ids.slice(0, MAX_COMMITS)) {
        const [epoch, author, subject] = (await runGit(root, ['show', '-s', '--format=%ct%n%an%n%s', hash], signal)).split(/\r?\n/u)
        const time = Number(epoch) * 1000
        if (time < from) continue
        const filesChanged = (await runGit(root, ['show', '--format=', '--name-only', '--no-renames', hash], signal)).split(/\r?\n/u).filter(Boolean)
        result.commits.push({ hash, shortHash: hash.slice(0, 7), subject, author, date: new Date(time).toISOString(), filesChanged })
      }
    }
  } catch (error) {
    result.warnings.push(`Git 提交历史读取失败：${String(error instanceof Error ? error.message : error)}`)
  }
  try {
    result.uncommittedChanges = parseStatus(await runGit(root, ['status', '--porcelain=v1', '-z', '--untracked-files=normal'], signal))
    result.todos = await collectTodos(root, result.uncommittedChanges)
  } catch (error) {
    result.warnings.push(`Git 工作区状态读取失败：${String(error instanceof Error ? error.message : error)}`)
  }
  return result
}
