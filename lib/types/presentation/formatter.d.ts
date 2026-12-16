/**
 * [Person E — Presentation Layer: One-Screen Markdown Formatter]
 */
import type { StandupExportOutcome, StandupResult } from '../types.ts';
/**
 * Render a `StandupResult` (without `markdown`) into a concise, one-screen Markdown brief
 * focused on "how to resume work right now".
 */
export declare function renderStandupMarkdown(result: Omit<StandupResult, 'markdown'>): string;
/** Format a compact status footer describing clipboard copy / `.md` save outcomes. */
export declare function formatExportFooter(outcome: StandupExportOutcome): string;
