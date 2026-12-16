import type { StandupCollectedData, StandupOptions, StandupResult } from '../types.ts';
/** Report evidence is displayed as plain inline text, even if it contains Markdown. */
export declare function inlineText(value: string, maxLength?: number): string;
export declare function buildLocalReport(data: StandupCollectedData, days: StandupOptions['days']): Omit<StandupResult, 'markdown'>;
