/**
 * [Person E — Presentation Layer: One-Screen Markdown Formatter]
 */
import type { StandupDraft, StandupExportOutcome } from '../types.ts';
/**
 * Render a structured `StandupDraft` into a concise, one-screen Markdown brief
 * focused on "how to resume work right now".
 */
export declare function renderStandupMarkdown(result: StandupDraft): string;
/** Format a compact status footer describing clipboard copy / `.md` save outcomes. */
export declare function formatExportFooter(outcome: StandupExportOutcome): string;
