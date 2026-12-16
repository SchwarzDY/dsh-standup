/**
 * [Person E — Slash Command Registration (`/standup`)]
 *
 * Registers `/standup` on DSH's human-command registry (`@deepseek-ai/dsh-commands`).
 * Runs directly without polluting the LLM conversation history, returning a formatted
 * one-screen standup brief and optional clipboard / `.md` export confirmation.
 */
import type { Context } from '@deepseek-ai/cordis';
import type { CommandDefinition } from '@deepseek-ai/dsh-commands';
import type { StandupService } from '../types.ts';
import { type ClipboardCommandRunner } from './exporter.ts';
export interface RegisterStandupCommandOptions {
    cwd?: string;
    runClipboardCommand?: ClipboardCommandRunner;
}
export declare function createStandupCommandDefinition(service: StandupService, options?: RegisterStandupCommandOptions): CommandDefinition;
export declare function registerStandupCommand(ctx: Context, service: StandupService, options?: RegisterStandupCommandOptions): () => void;
