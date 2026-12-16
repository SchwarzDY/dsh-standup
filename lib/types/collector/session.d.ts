import type { Context } from '@deepseek-ai/cordis';
import type { CollectedSessionSnippet } from '../types.ts';
interface EventRecord {
    type: string;
    seq: number;
    time: number;
    data: any;
}
/** Pure projection: keep the exact DSH event sequence for later source navigation. */
export declare function projectSessionEvents(sessionId: string, events: EventRecord[], from: number): CollectedSessionSnippet[];
export interface SessionCollection {
    sessions: CollectedSessionSnippet[];
    warnings: string[];
}
/** Use the public sessionQuery service; do not inspect DSH persistence files. */
export declare function collectSessions(ctx: Context | undefined, workspace: string, from: number, signal?: AbortSignal): Promise<SessionCollection>;
export {};
