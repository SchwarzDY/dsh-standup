/**
 * [Person E — Export Layer: Save as `.md` & Cross-Platform Clipboard Copy]
 */
import type { StandupExportOptions, StandupExportOutcome } from '../types.ts';
export type ClipboardCommandRunner = (command: string, args: string[], input: string) => Promise<void>;
/** Build default export filename like `standup-2026-12-12.md`. */
export declare function buildDefaultStandupFilename(date?: Date): string;
/** Save standup Markdown to disk (creating parent directories if needed). */
export declare function saveStandupMarkdown(markdown: string, options?: {
    cwd?: string;
    filePath?: string;
    date?: Date;
}): Promise<{
    ok: true;
    filePath: string;
} | {
    ok: false;
    error: string;
}>;
/**
 * Copy UTF-8 text to the OS clipboard.
 * On Windows, uses PowerShell `Set-Clipboard` with UTF-8 stdin instead of `clip.exe`
 * so Chinese characters are preserved accurately.
 */
export declare function copyToClipboard(text: string, options?: {
    platform?: NodeJS.Platform;
    runCommand?: ClipboardCommandRunner;
}): Promise<{
    ok: true;
    method: string;
} | {
    ok: false;
    error: string;
}>;
/** Execute requested clipboard / file export actions without aborting brief display. */
export declare function executeExports(markdown: string, exportOptions: StandupExportOptions, runtimeOptions?: {
    cwd?: string;
    date?: Date;
    platform?: NodeJS.Platform;
    runClipboardCommand?: ClipboardCommandRunner;
}): Promise<StandupExportOutcome>;
