/** Person C: collect facts without making progress or blocker judgments. */
import type { Context } from '@deepseek-ai/cordis'
import type { StandupCollectedData, StandupOptions } from '../types.ts'
import { collectGit } from './git.ts'
import { collectSessions } from './session.ts'

export const DEFAULT_STANDUP_DAYS = 3

export async function collectStandupData(
  ctx: Context | undefined,
  options: StandupOptions = {},
): Promise<StandupCollectedData> {
  const workspace = options.cwd ?? process.cwd()
  const days = Math.max(1, Math.min(Math.trunc(options.days ?? DEFAULT_STANDUP_DAYS), 30))
  const from = Date.now() - days * 24 * 60 * 60 * 1000
  const [git, session] = await Promise.all([
    collectGit(workspace, from, options.signal),
    collectSessions(ctx, workspace, from, options.signal),
  ])
  return {
    workspace: git.root ?? workspace,
    isGitRepo: git.isGitRepo,
    ...(git.branch ? { branch: git.branch } : {}),
    commits: git.commits,
    uncommittedChanges: git.uncommittedChanges,
    sessions: session.sessions,
    todos: git.todos,
    warnings: [...git.warnings, ...session.warnings],
    collectedAt: new Date().toISOString(),
  }
}
