/**
 * [Person E — Agent Tool Registration (`generate_standup`)]
 *
 * Exposes `generate_standup` via `@deepseek-ai/dsh-tools` so users can also ask the
 * agent in natural language (e.g. "我上次做到哪了，现在先接什么？" or "生成开工简报并保存")
 * in both Web and Headless DSH profiles.
 */

import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { StandupDemoScenario, StandupExportOutcome, StandupResult, StandupService } from '../types.ts'
import { executeExports, type ClipboardCommandRunner } from './exporter.ts'
import { formatExportFooter } from './formatter.ts'
import { resolveWorkspaceCwd } from './workspace.ts'

export interface RegisterStandupToolOptions {
  cwd?: string
  runClipboardCommand?: ClipboardCommandRunner
}

interface StandupToolPayload {
  result: StandupResult
  exportOutcome: StandupExportOutcome
}

export function registerStandupTool(
  ctx: Context,
  service: StandupService,
  options: RegisterStandupToolOptions = {},
): () => void {
  return ctx.tools.register(
    defineTool({
      name: 'generate_standup',
      description:
        'Generate a concise one-screen daily standup brief ("开工简报") showing last progress, ' +
        'open blockers with freshness labels, and concrete next steps. Use when the user returns ' +
        'to a project, switches context, or asks "what was I working on / what should I pick up next?". ' +
        'Optionally copies the brief to clipboard or saves it as a Markdown file.',
      parameters: {
        days: {
          type: 'integer',
          description: 'Lookback window (1-30 days). Use 1 for a daily report or 7 for a weekly report.',
        },
        copy: {
          type: 'boolean',
          description: 'Copy the rendered Markdown standup brief to the system clipboard.',
        },
        save: {
          type: 'boolean',
          description: 'Save the rendered Markdown standup brief as a `.md` file.',
        },
        savePath: {
          type: 'string',
          description: 'Custom target file path when `save` is true (defaults to `standup-YYYY-MM-DD.md`).',
        },
        demo: {
          type: 'string',
          enum: ['normal', 'stale', 'empty', 'fallback'] as const,
          description: 'Optional mock demo scenario (`normal`, `stale`, `empty`, `fallback`).',
        },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => {
          const payload = value as unknown as StandupToolPayload
          const text = `${payload.result.markdown}${formatExportFooter(payload.exportOutcome)}`
          return [{ type: 'text', text }]
        },
      },
      execute: async (args, exec) => {
        const cwd = resolveWorkspaceCwd(exec?.agent, options.cwd)
        const days = typeof args.days === 'number'
          ? Math.max(1, Math.min(Math.trunc(args.days), 30))
          : undefined
        const demo = args.demo as StandupDemoScenario | undefined

        const result = await service.generate({
          cwd,
          days,
          demo,
          modelRoute: demo === undefined ? exec?.agent?.model?.current?.() : undefined,
          signal: exec?.signal,
        })

        const exportOutcome = await executeExports(
          result.markdown,
          {
            copy: args.copy === true,
            save: args.save === true || Boolean(args.savePath),
            savePath: args.savePath,
          },
          {
            cwd,
            runClipboardCommand: options.runClipboardCommand,
          },
        )

        return {
          result,
          exportOutcome,
        } as unknown as Record<string, never>
      },
      timeoutMs: 30000,
    }),
  )
}
