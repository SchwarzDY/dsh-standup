/**
 * [Person E — Slash Command Registration (`/standup`)]
 *
 * Registers `/standup` on DSH's human-command registry (`@deepseek-ai/dsh-commands`).
 * Runs directly without polluting the LLM conversation history, returning a formatted
 * one-screen standup brief and optional clipboard / `.md` export confirmation.
 */

import type { Context } from '@deepseek-ai/cordis'
import type { CommandDefinition, CommandInvocation, CommandResult } from '@deepseek-ai/dsh-commands'
import type { StandupService } from '../types.ts'
import { parseStandupArgs, STANDUP_USAGE } from './args.ts'
import { executeExports, type ClipboardCommandRunner } from './exporter.ts'
import { formatExportFooter } from './formatter.ts'
import { resolveWorkspaceCwd } from './workspace.ts'

export interface RegisterStandupCommandOptions {
  cwd?: string
  runClipboardCommand?: ClipboardCommandRunner
}

export function createStandupCommandDefinition(
  service: StandupService,
  options: RegisterStandupCommandOptions = {},
): CommandDefinition {
  return {
    name: 'standup',
    description: '生成每日开工简报（上次做到哪了、未解阻塞、现在先接什么），支持 --copy / --save',
    input: {
      hint: '[--days N] [--copy] [--save [path]] [--demo normal|stale|empty|fallback]',
    },
    handler: async (invocation: CommandInvocation): Promise<CommandResult> => {
      const parsed = parseStandupArgs(invocation.rawInput ?? '')
      if (!parsed.ok) {
        return { kind: 'error', text: parsed.error }
      }

      if (parsed.value.help) {
        return { kind: 'success', text: STANDUP_USAGE }
      }

      try {
        const cwd = resolveWorkspaceCwd(invocation.agent, options.cwd)
        const result = await service.generate({
          cwd,
          days: parsed.value.days,
          demo: parsed.value.demo,
          modelRoute: parsed.value.demo === undefined ? invocation.agent?.model?.current?.() : undefined,
          signal: invocation.signal,
        })

        const exportOutcome = await executeExports(
          result.markdown,
          parsed.value.exportOptions,
          {
            cwd,
            runClipboardCommand: options.runClipboardCommand,
          },
        )

        return {
          kind: 'success',
          text: `${result.markdown}${formatExportFooter(exportOutcome)}`,
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return {
          kind: 'error',
          text: `生成开工简报失败：${message}`,
        }
      }
    },
  }
}

export function registerStandupCommand(
  ctx: Context,
  service: StandupService,
  options: RegisterStandupCommandOptions = {},
): () => void {
  return ctx.commands.register(createStandupCommandDefinition(service, options))
}
