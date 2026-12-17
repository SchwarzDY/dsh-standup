/**
 * dsh-standup — Daily Standup Brief plugin for DeepSeek Harness (DSH).
 *
 * Host composition root (`apply(ctx)`):
 * - Assembles the `collector -> generator -> formatter` pipeline via `src/pipeline.ts`.
 * - Registers the `generate_standup` agent tool and (when available) the `/standup` slash command.
 * - Binds Cordis `ctx.effect()` disposers so unloading or hot-reloading cleans up registrations.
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
export { createMockStandupDraft, generateStandupDraft } from './generator/index.ts';
export { MODEL_SUMMARY_MAX_TOKENS, MODEL_SUMMARY_TIMEOUT_MS } from './generator/model.ts';
export { createMockStandupResult, createStandupPipeline, generateStandup, generateStandupFromData, type StandupPipelineDeps, } from './pipeline.ts';
export { parseStandupArgs, STANDUP_USAGE } from './presentation/args.ts';
export { buildDefaultStandupFilename, copyToClipboard, executeExports, saveStandupMarkdown, } from './presentation/exporter.ts';
export { formatExportFooter, renderStandupMarkdown } from './presentation/formatter.ts';
export { resolveWorkspaceCwd } from './presentation/workspace.ts';
export type * from './types.ts';
