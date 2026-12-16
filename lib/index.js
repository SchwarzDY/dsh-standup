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
import { generateStandup } from "./generator/index.js";
import { registerStandupCommand } from "./presentation/command.js";
import { registerStandupTool } from "./presentation/tool.js";
export const name = 'dsh-standup';
export const inject = ['tools'];
export function createDefaultStandupService(ctx) {
    return {
        generate: (options) => generateStandup(ctx, options),
    };
}
export function apply(ctx, config = {}) {
    const service = config.service ?? createDefaultStandupService(ctx);
    registerStandupTool(ctx, service, config);
    // `/standup` requires `@deepseek-ai/dsh-commands` (available in interactive UI profiles like `web`).
    // Attach it conditionally so headless / minimal profiles still load `dsh-standup` cleanly.
    if (typeof ctx.inject === 'function') {
        ctx.inject(['commands'], (cmdCtx) => {
            registerStandupCommand(cmdCtx, service, config);
        });
    }
    else {
        const commands = (typeof ctx.get === 'function' ? ctx.get('commands') : undefined) ??
            ctx.commands;
        if (commands && typeof commands.register === 'function') {
            registerStandupCommand(ctx, service, config);
        }
    }
}
export { collectStandupData, DEFAULT_STANDUP_DAYS } from "./collector/index.js";
export { generateStandup, generateStandupFromData } from "./generator/index.js";
export { createMockStandupResult } from "./generator/mock.js";
export { MODEL_SUMMARY_MAX_TOKENS, MODEL_SUMMARY_TIMEOUT_MS } from "./generator/model.js";
export { parseStandupArgs, STANDUP_USAGE } from "./presentation/args.js";
export { buildDefaultStandupFilename, copyToClipboard, executeExports, saveStandupMarkdown, } from "./presentation/exporter.js";
export { formatExportFooter, renderStandupMarkdown } from "./presentation/formatter.js";
export { resolveWorkspaceCwd } from "./presentation/workspace.js";
