/**
 * [Person C — Data Collection Layer]
 *
 * Owner: Person C
 * Responsibility:
 * 1. Read recent git commits (`git log`) and changed files in the current workspace.
 * 2. Read uncommitted working-tree changes (`git status --porcelain`) and optional TODOs.
 * 3. Read recent DSH session history via DSH runtime services (gracefully degrading if absent).
 * 4. Return a normalized `StandupCollectedData` object for Person D to consume.
 *
 * Replace this stub with the real collector implementation on your feature branch (`feat/collector`).
 */

import type { Context } from '@deepseek-ai/cordis'
import type { StandupCollectedData, StandupOptions } from '../types.ts'

export async function collectStandupData(
  _ctx: Context | undefined,
  options: StandupOptions = {},
): Promise<StandupCollectedData> {
  const workspace = options.cwd ?? process.cwd()

  // TODO(Person C):
  // 1. Detect whether `workspace` is a git repo (`git rev-parse --is-inside-work-tree`).
  // 2. Collect recent commits (`git log`) and current branch (`git branch --show-current`).
  // 3. Collect uncommitted file changes (`git status --porcelain`).
  // 4. Query DSH session history service via `_ctx?.get(...)` with safe fallback.
  // 5. Extract TODO/FIXME items from recently modified files (optional enhancement).
  return {
    workspace,
    isGitRepo: false,
    commits: [],
    uncommittedChanges: [],
    sessions: [],
    todos: [],
    warnings: ['数据采集模块（Person C）尚未接入，当前处于初始化占位状态。'],
    collectedAt: new Date().toISOString(),
  }
}
