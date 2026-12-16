import type { Context } from '@deepseek-ai/cordis'
import { collectStandupData } from '../collector/index.ts'
import { renderStandupMarkdown } from '../presentation/formatter.ts'
import type { StandupCollectedData, StandupOptions, StandupResult } from '../types.ts'
import { createMockStandupResult } from './mock.ts'
import { summarizeCommits } from './model.ts'
import { buildLocalReport, inlineText } from './report.ts'

/** Produce a report from collector data without depending on a live Git workspace. */
export async function generateStandupFromData(
  data: StandupCollectedData,
  options: StandupOptions = {},
  ctx?: Context,
): Promise<StandupResult> {
  options.signal?.throwIfAborted()
  const report = buildLocalReport(data, options.days)
  if (data.commits.length > 0) {
    try {
      const summary = await summarizeCommits(ctx, data.commits, options)
      options.signal?.throwIfAborted()
      report.sections.lastProgress.unshift(`模型摘要：${inlineText(summary, 300)}`)
    } catch {
      options.signal?.throwIfAborted()
      report.sourceMode = 'fallback'
      report.warnings.push('DSH 模型摘要不可用，已根据本地证据生成简报。')
    }
  }
  return { ...report, markdown: renderStandupMarkdown(report) }
}

export async function generateStandup(
  ctx: Context | undefined,
  options: StandupOptions = {},
): Promise<StandupResult> {
  options.signal?.throwIfAborted()
  if (options.demo !== undefined) {
    return createMockStandupResult(options.demo, options)
  }

  return generateStandupFromData(await collectStandupData(ctx, options), options, ctx)
}
