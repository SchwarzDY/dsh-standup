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

import type { Context } from '@deepseek-ai/cordis'
import { generateStandup } from './generator/index.ts'
import { registerStandupCommand, type RegisterStandupCommandOptions } from './presentation/command.ts'
import { registerStandupTool, type RegisterStandupToolOptions } from './presentation/tool.ts'
import type { StandupService } from './types.ts'

export const name = 'dsh-standup'
export const inject = ['tools']

export interface StandupPluginConfig extends RegisterStandupCommandOptions, RegisterStandupToolOptions {
  /** Optional custom service override (primarily for tests or custom pipelines). */
  service?: StandupService
}

export function createDefaultStandupService(ctx?: Context): StandupService {
  return {
    generate: (options) => generateStandup(ctx, options),
  }
}

function bindDisposer(ctx: Context, dispose: () => void): void {
  if (typeof ctx.effect === 'function') {
    ctx.effect(() => dispose)
  }
}

export function apply(ctx: Context, config: StandupPluginConfig = {}): void {
  const service = config.service ?? createDefaultStandupService(ctx)

  const disposeTool = registerStandupTool(ctx, service, config)
  bindDisposer(ctx, disposeTool)

  // `/standup` requires `@deepseek-ai/dsh-commands` (available in interactive UI profiles like `web`).
  // Attach it conditionally so headless / minimal profiles still load `dsh-standup` cleanly.
  // Bind the disposer explicitly via `ctx.effect` so disabling or hot-reloading the plugin unregisters `/standup`.
  if (typeof ctx.inject === 'function') {
    ctx.inject(['commands'], (cmdCtx) => {
      const disposeCommand = registerStandupCommand(cmdCtx, service, config)
      bindDisposer(cmdCtx, disposeCommand)
    })
  } else {
    const commands =
      (typeof ctx.get === 'function' ? ctx.get('commands') : undefined) ??
      (ctx as unknown as { commands?: Context['commands'] }).commands
    if (commands && typeof commands.register === 'function') {
      const disposeCommand = registerStandupCommand(ctx, service, config)
      bindDisposer(ctx, disposeCommand)
    }
  }
}

export { collectStandupData, DEFAULT_STANDUP_DAYS } from './collector/index.ts'
export { generateStandup, generateStandupFromData } from './generator/index.ts'
export { createMockStandupResult } from './generator/mock.ts'
export { MODEL_SUMMARY_MAX_TOKENS, MODEL_SUMMARY_TIMEOUT_MS } from './generator/model.ts'
export { parseStandupArgs, STANDUP_USAGE } from './presentation/args.ts'
export {
  buildDefaultStandupFilename,
  copyToClipboard,
  executeExports,
  saveStandupMarkdown,
} from './presentation/exporter.ts'
export { formatExportFooter, renderStandupMarkdown } from './presentation/formatter.ts'
export { resolveWorkspaceCwd } from './presentation/workspace.ts'
export type * from './types.ts'
