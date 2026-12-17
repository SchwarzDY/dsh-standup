/**
 * [Person D — Standup Brief Generation Core]
 *
 * Pure domain synthesis & optional LLM polishing layer.
 * Depends ONLY on `src/types.ts` and sibling generator helpers — never imports
 * `collector/`, `presentation/`, or `@deepseek-ai/cordis`.
 */

import type {
  ServiceLookup,
  StandupCollectedData,
  StandupDemoScenario,
  StandupDraft,
  StandupOptions,
} from '../types.ts'
import { createMockStandupDraft } from './mock.ts'
import { summarizeCommits } from './model.ts'
import { buildLocalReport, inlineText } from './report.ts'

/** Produce a structured `StandupDraft` from collected evidence without touching Git or Markdown presentation. */
export async function generateStandupDraft(
  data: StandupCollectedData,
  options: StandupOptions = {},
  services?: ServiceLookup,
): Promise<StandupDraft> {
  options.signal?.throwIfAborted()
  const report = buildLocalReport(data, options.days)
  if (data.commits.length > 0) {
    try {
      const summary = await summarizeCommits(services, data.commits, options)
      options.signal?.throwIfAborted()
      report.sections.lastProgress.unshift(`模型摘要：${inlineText(summary, 300)}`)
    } catch {
      options.signal?.throwIfAborted()
      report.sourceMode = 'fallback'
      report.warnings.push('DSH 模型摘要不可用，已根据本地证据生成简报。')
    }
  }
  return report
}

export { createMockStandupDraft, buildLocalReport, inlineText, summarizeCommits }
export type { StandupDemoScenario }
