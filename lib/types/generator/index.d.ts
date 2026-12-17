/**
 * [Person D — Standup Brief Generation Core]
 *
 * Pure domain synthesis & optional LLM polishing layer.
 * Depends ONLY on `src/types.ts` and sibling generator helpers — never imports
 * `collector/`, `presentation/`, or `@deepseek-ai/cordis`.
 */
import type { ServiceLookup, StandupCollectedData, StandupDemoScenario, StandupDraft, StandupOptions } from '../types.ts';
import { createMockStandupDraft } from './mock.ts';
import { summarizeCommits } from './model.ts';
import { buildLocalReport, inlineText } from './report.ts';
/** Produce a structured `StandupDraft` from collected evidence without touching Git or Markdown presentation. */
export declare function generateStandupDraft(data: StandupCollectedData, options?: StandupOptions, services?: ServiceLookup): Promise<StandupDraft>;
export { createMockStandupDraft, buildLocalReport, inlineText, summarizeCommits };
export type { StandupDemoScenario };
