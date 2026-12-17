/**
 * dsh-standup — Daily Standup Brief plugin for DeepSeek Harness (DSH).
 *
 * Host composition root (`apply(ctx)`):
 * - Assembles the `collector -> generator -> formatter` pipeline via `src/pipeline.ts`.
 * - Registers the `generate_standup` agent tool and (when available) the `/standup` slash command.
 * - Binds Cordis `ctx.effect()` disposers so unloading or hot-reloading cleans up registrations.
 */
import { createStandupPipeline } from "./pipeline.js";
import { registerStandupCommand } from "./presentation/command.js";
import { registerStandupTool } from "./presentation/tool.js";
export const name = 'dsh-standup';
export const inject = ['tools'];
export function createDefaultStandupService(ctx) {
    return createStandupPipeline({ services: ctx });
}
function bindDisposer(ctx, dispose) {
    if (typeof ctx.effect === 'function') {
        ctx.effect(() => dispose);
    }
}
export function apply(ctx, config = {}) {
    const service = config.service ?? createDefaultStandupService(ctx);
    const disposeTool = registerStandupTool(ctx, service, config);
    bindDisposer(ctx, disposeTool);
    // `/standup` requires `@deepseek-ai/dsh-commands` (available in interactive UI profiles like `web`).
    // Attach it conditionally so headless / minimal profiles still load `dsh-standup` cleanly.
    // Bind the disposer explicitly via `ctx.effect` so disabling or hot-reloading the plugin unregisters `/standup`.
    if (typeof ctx.inject === 'function') {
        ctx.inject(['commands'], (cmdCtx) => {
            const disposeCommand = registerStandupCommand(cmdCtx, service, config);
            bindDisposer(cmdCtx, disposeCommand);
        });
    }
    else {
        const commands = (typeof ctx.get === 'function' ? ctx.get('commands') : undefined) ??
            ctx.commands;
        if (commands && typeof commands.register === 'function') {
            const disposeCommand = registerStandupCommand(ctx, service, config);
            bindDisposer(ctx, disposeCommand);
        }
    }
}
export { collectStandupData, DEFAULT_STANDUP_DAYS } from "./collector/index.js";
export { createMockStandupDraft, generateStandupDraft } from "./generator/index.js";
export { MODEL_SUMMARY_MAX_TOKENS, MODEL_SUMMARY_TIMEOUT_MS } from "./generator/model.js";
export { createMockStandupResult, createStandupPipeline, generateStandup, generateStandupFromData, } from "./pipeline.js";
export { parseStandupArgs, STANDUP_USAGE } from "./presentation/args.js";
export { buildDefaultStandupFilename, copyToClipboard, executeExports, saveStandupMarkdown, } from "./presentation/exporter.js";
export { formatExportFooter, renderStandupMarkdown } from "./presentation/formatter.js";
export { resolveWorkspaceCwd } from "./presentation/workspace.js";
