import type { Context } from '@deepseek-ai/cordis';
import type { StandupCollectedData, StandupOptions, StandupResult } from '../types.ts';
/** Produce a report from collector data without depending on a live Git workspace. */
export declare function generateStandupFromData(data: StandupCollectedData, options?: StandupOptions, ctx?: Context): Promise<StandupResult>;
export declare function generateStandup(ctx: Context | undefined, options?: StandupOptions): Promise<StandupResult>;
