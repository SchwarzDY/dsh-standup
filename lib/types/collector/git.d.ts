import type { CollectedCommit, CollectedFileChange } from '../types.ts';
export interface GitCollection {
    root?: string;
    isGitRepo: boolean;
    branch?: string;
    commits: CollectedCommit[];
    uncommittedChanges: CollectedFileChange[];
    todos: string[];
    warnings: string[];
}
/** Git CLI is the only Git dependency; every command is read-only. */
export declare function collectGit(cwd: string, from: number, signal?: AbortSignal): Promise<GitCollection>;
