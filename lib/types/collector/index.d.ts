/** Person C: collect facts without making progress or blocker judgments. */
import type { ServiceLookup, StandupCollectedData, StandupOptions } from '../types.ts';
export declare const DEFAULT_STANDUP_DAYS = 3;
export declare function collectStandupData(services: ServiceLookup | undefined, options?: StandupOptions): Promise<StandupCollectedData>;
