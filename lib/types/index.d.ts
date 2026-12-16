/**
 * dsh-standup — Daily Standup Brief plugin for DeepSeek Harness (DSH).
 *
 * Answers "我上次做到哪了，现在先接什么？" in one concise screen:
 * - Registers the `generate_standup` agent tool (works in web, headless, and SDK profiles).
 * - Optionally registers the `/standup` slash command whenever DSH's `commands` service is present.
 *
 * Team module layout:
 * - Person C: `src/collector/`     (git log, working tree changes, DSH session history)
 * - Person D: `src/generator/`     (progress synthesis, blocker freshness, LLM polish & fallback)
 * - Person E: `src/presentation/`  (`/standup` command, tool presentation, clipboard & `.md` export)
 */
import type { Context } from '@deepseek-ai/cordis';
import { type RegisterStandupCommandOptions } from './presentation/command.ts';
import { type RegisterStandupToolOptions } from './presentation/tool.ts';
import type { StandupService } from './types.ts';
export declare const name = "dsh-standup";
export declare const inject: string[];
export interface StandupPluginConfig extends RegisterStandupCommandOptions, RegisterStandupToolOptions {
    /** Optional custom service override (primarily for tests or custom pipelines). */
    service?: StandupService;
}
export declare function createDefaultStandupService(ctx?: Context): StandupService;
export declare function apply(ctx: Context, config?: StandupPluginConfig): void;
export { collectStandupData, DEFAULT_STANDUP_DAYS } from './collector/index.ts';
export { generateStandup, generateStandupFromData } from './generator/index.ts';
export { createMockStandupResult } from './generator/mock.ts';
export { MODEL_SUMMARY_MAX_TOKENS, MODEL_SUMMARY_TIMEOUT_MS } from './generator/model.ts';
export { parseStandupArgs, STANDUP_USAGE } from './presentation/args.ts';
export { buildDefaultStandupFilename, copyToClipboard, executeExports, saveStandupMarkdown, } from './presentation/exporter.ts';
export { formatExportFooter, renderStandupMarkdown } from './presentation/formatter.ts';
export { resolveWorkspaceCwd } from './presentation/workspace.ts';
export type * from './types.ts';
