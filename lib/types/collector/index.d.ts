/** Person C: collect facts without making progress or blocker judgments. */
import type { Context } from '@deepseek-ai/cordis';
import type { StandupCollectedData, StandupOptions } from '../types.ts';
export declare const DEFAULT_STANDUP_DAYS = 3;
export declare function collectStandupData(ctx: Context | undefined, options?: StandupOptions): Promise<StandupCollectedData>;
