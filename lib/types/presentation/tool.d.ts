/**
 * [Person E — Agent Tool Registration (`generate_standup`)]
 *
 * Exposes `generate_standup` via `@deepseek-ai/dsh-tools` so users can also ask the
 * agent in natural language (e.g. "我上次做到哪了，现在先接什么？" or "生成开工简报并保存")
 * in both Web and Headless DSH profiles.
 */
import type { Context } from '@deepseek-ai/cordis';
import type { StandupService } from '../types.ts';
import { type ClipboardCommandRunner } from './exporter.ts';
export interface RegisterStandupToolOptions {
    cwd?: string;
    runClipboardCommand?: ClipboardCommandRunner;
}
export declare function registerStandupTool(ctx: Context, service: StandupService, options?: RegisterStandupToolOptions): () => void;
