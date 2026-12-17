import type { CollectedCommit, ServiceLookup, StandupOptions } from '../types.ts';
export declare const MODEL_SUMMARY_TIMEOUT_MS = 15000;
export declare const MODEL_SUMMARY_MAX_TOKENS = 1024;
export declare function summarizeCommits(services: ServiceLookup | undefined, commits: readonly CollectedCommit[], { modelRoute, signal }: StandupOptions): Promise<string>;
