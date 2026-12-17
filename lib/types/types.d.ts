/**
 * Shared data contracts across the 3-person team (C -> D -> E).
 *
 * - Person C (Collector) produces `StandupCollectedData`.
 * - Person D (Generator) consumes `StandupCollectedData` and produces `StandupResult`.
 * - Person E (Presentation) renders, copies, and exports `StandupResult`.
 */
export type StandupDemoScenario = 'normal' | 'stale' | 'empty' | 'fallback';
/** Options accepted by the standup pipeline (`/standup` command and `generate_standup` tool). */
export interface StandupOptions {
    /** Workspace directory to inspect (defaults to process.cwd()). */
    cwd?: string;
    /** Optional lookback window in days; defaults to resuming the most recent work session. */
    days?: number;
    /**
     * Optional built-in mock scenario for Person E UI/demo testing before C & D merge,
     * or for deterministic course-demo playback.
     */
    demo?: StandupDemoScenario;
    /** Provider and model selected for the invoking DSH Agent. */
    modelRoute?: {
        provider: string;
        model: string;
    };
    /** Cooperative cancellation signal from DSH runtime. */
    signal?: AbortSignal;
}
/** Git commit summary collected by Person C. */
export interface CollectedCommit {
    hash: string;
    shortHash: string;
    subject: string;
    author?: string;
    date: string;
    filesChanged: string[];
}
/** Working tree file change collected by Person C. */
export interface CollectedFileChange {
    path: string;
    status: 'modified' | 'added' | 'deleted' | 'renamed' | 'untracked';
}
/** Session snippet collected from DSH session history by Person C. */
export interface CollectedSessionSnippet {
    sessionId: string;
    timestamp: string;
    role: 'user' | 'assistant' | 'system';
    excerpt: string;
    /** Raw event sequence in the owning DSH session; optional for older producers and mocks. */
    seq?: number;
    /** A failed tool result is evidence of a past failure, not proof of a current blocker. */
    kind?: 'message' | 'tool-failure';
}
/**
 * Output of Person C (Data Collector) and input to Person D (Generator).
 */
export interface StandupCollectedData {
    /** Workspace root path that was inspected. */
    workspace: string;
    /** Whether the workspace is inside a Git repository. */
    isGitRepo: boolean;
    /** Current branch name, if inside a Git repository. */
    branch?: string;
    /** Recent commits within the lookback window. */
    commits: CollectedCommit[];
    /** Uncommitted working tree changes (staged, unstaged, untracked). */
    uncommittedChanges: CollectedFileChange[];
    /** Recent DSH conversation snippets related to this workspace. */
    sessions: CollectedSessionSnippet[];
    /** TODO / FIXME annotations or pending tasks extracted from changed files. */
    todos: string[];
    /** Non-fatal collection warnings (e.g. not a git repo, session API unavailable). */
    warnings: string[];
    /** ISO timestamp when data collection completed. */
    collectedAt: string;
}
/** Freshness label for an open blocker so stale failures are never stated as current truth. */
export type BlockerStatus = 'active' | 'needs-confirmation' | 'possibly-stale';
/** One unresolved issue or blocker surfaced in the standup brief. */
export interface StandupBlocker {
    summary: string;
    status: BlockerStatus;
    /** Optional evidence or reason explaining why this blocker is active or needs confirmation. */
    evidence?: string;
}
/** One clickable/traceable source backing a statement in the brief. */
export interface StandupSource {
    kind: 'commit' | 'session' | 'file';
    ref: string;
    label: string;
}
/**
 * Minimal runtime service-locator port (satisfied by Cordis `Context` and plain test doubles).
 * Keeps `collector/` and `generator/` decoupled from the concrete `@deepseek-ai/cordis` package.
 */
export interface ServiceLookup {
    get?(name: string): unknown;
}
/**
 * Structured standup brief before Markdown serialization.
 * Produced by Person D (`generator/`) and rendered by Person E (`presentation/formatter.ts`).
 */
export interface StandupDraft {
    /** Brief headline, e.g. "开工简报 · 2026-12-12". */
    title: string;
    /** ISO timestamp when the brief was generated. */
    generatedAt: string;
    /** Workspace path or name shown in the brief header. */
    workspace: string;
    /** Whether this brief came from real data, LLM-degraded local data, or mock data. */
    sourceMode: 'live' | 'fallback' | 'mock';
    /** Daily/weekly variants selected by the existing 1-day or 7-day lookback. */
    period?: 'daily' | 'weekly';
    /** Structured sections for one-screen rendering and potential future sidebar cards. */
    sections: {
        /** What was worked on most recently ("上次做到哪了"). */
        lastProgress: string[];
        /** Current working-tree changes and recent session leads, when collected. */
        inProgress?: string[];
        /** Unresolved problems or blockers with explicit freshness state ("尚未解决的问题"). */
        openBlockers: StandupBlocker[];
        /** Concrete, prioritized next steps to resume work ("现在先接什么"). */
        nextSteps: string[];
        /** Traceable commits, sessions, or changed files ("原始出处"). */
        sources: StandupSource[];
    };
    /** Non-fatal notices (e.g. non-git workspace, no recent session, LLM unavailable fallback). */
    warnings: string[];
}
/**
 * Rendered standup brief delivered to Person E's presentation and export layers.
 * Keep fields JSON-serializable so DSH tool output validation passes cleanly.
 */
export interface StandupResult extends StandupDraft {
    /** Pre-rendered Markdown body ready to display, copy, or save as a `.md` file. */
    markdown: string;
}
/** Pure renderer contract turning a structured `StandupDraft` into Markdown text. */
export type StandupRenderer = (draft: StandupDraft) => string;
/** Collector contract producing normalized workspace facts for the pipeline. */
export type StandupCollector = (options?: StandupOptions) => Promise<StandupCollectedData>;
/** Export options parsed from `/standup` arguments or tool parameters. */
export interface StandupExportOptions {
    copy?: boolean;
    save?: boolean;
    savePath?: string;
}
/** Result returned after attempting clipboard copy and/or `.md` file export. */
export interface StandupExportOutcome {
    copied?: {
        ok: boolean;
        method?: string;
        error?: string;
    };
    saved?: {
        ok: boolean;
        filePath?: string;
        error?: string;
    };
}
/** Dependency-injection seam allowing tests and Person D to swap the standup generator cleanly. */
export interface StandupService {
    generate(options?: StandupOptions): Promise<StandupResult>;
}
