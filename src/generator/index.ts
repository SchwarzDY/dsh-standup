/**
 * [Person D — Standup Brief Generation Core]
 *
 * Owner: Person D
 * Responsibility:
 * 1. Consume `StandupCollectedData` produced by Person C (`collectStandupData`).
 * 2. Group recent work into "上次做到哪了" (lastProgress), "尚未解决的问题" (openBlockers),
 *    and "现在先接什么" (nextSteps), preserving traceable `sources`.
 * 3. Mark stale or unconfirmed blockers explicitly (`needs-confirmation` / `possibly-stale`)
 *    instead of stating yesterday's failures as today's facts.
 * 4. Optionally polish the summary with DSH's model API, degrading gracefully to local facts
 *    (`sourceMode: 'fallback'`) if the model call fails.
 * 5. Handle edge cases: no commits, non-git workspace, no sessions.
 *
 * Until C & D merge their real implementations, this entry delegates to the deterministic
 * mock generator so Person E can develop, test, and demo the full interaction & export flow.
 */

import type { Context } from '@deepseek-ai/cordis'
import { collectStandupData } from '../collector/index.ts'
import type { StandupOptions, StandupResult } from '../types.ts'
import { createMockStandupResult } from './mock.ts'

export async function generateStandup(
  ctx: Context | undefined,
  options: StandupOptions = {},
): Promise<StandupResult> {
  // Explicit demo mode always uses deterministic mock fixtures (useful for tests & presentations).
  if (options.demo !== undefined) {
    return createMockStandupResult(options.demo, options)
  }

  // TODO(Person D): Once Person C finishes `collectStandupData`, remove the mock fallback
  // below and build a real `StandupResult` from `collected` + `renderStandupMarkdown`.
  void collectStandupData
  void ctx
  return createMockStandupResult('normal', options)
}
