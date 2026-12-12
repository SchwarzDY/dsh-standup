/**
 * [Person E — Export Layer: Save as `.md` & Cross-Platform Clipboard Copy]
 */

import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, resolve } from 'node:path'
import type { StandupExportOptions, StandupExportOutcome } from '../types.ts'

export type ClipboardCommandRunner = (
  command: string,
  args: string[],
  input: string,
) => Promise<void>

function defaultRunWithStdin(command: string, args: string[], input: string): Promise<void> {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(command, args, {
      stdio: ['pipe', 'ignore', 'pipe'],
      windowsHide: true,
    })

    let stderr = ''
    child.stderr?.on('data', (chunk: Buffer | string) => {
      stderr += String(chunk)
    })

    child.on('error', (error) => {
      rejectPromise(error)
    })

    child.on('close', (code) => {
      if (code === 0) {
        resolvePromise()
      } else {
        rejectPromise(new Error(stderr.trim() || `${command} exited with code ${code ?? 'unknown'}`))
      }
    })

    child.stdin?.end(input, 'utf8')
  })
}

/** Build default export filename like `standup-2026-12-12.md`. */
export function buildDefaultStandupFilename(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `standup-${year}-${month}-${day}.md`
}

/** Save standup Markdown to disk (creating parent directories if needed). */
export async function saveStandupMarkdown(
  markdown: string,
  options: { cwd?: string; filePath?: string; date?: Date } = {},
): Promise<{ ok: true; filePath: string } | { ok: false; error: string }> {
  try {
    const baseDir = options.cwd ?? process.cwd()
    const rawTarget = options.filePath?.trim() || buildDefaultStandupFilename(options.date)
    const targetPath = isAbsolute(rawTarget) ? rawTarget : resolve(baseDir, rawTarget)
    await mkdir(dirname(targetPath), { recursive: true })
    await writeFile(targetPath, `${markdown.trimEnd()}\n`, 'utf8')
    return { ok: true, filePath: targetPath }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

/**
 * Copy UTF-8 text to the OS clipboard.
 * On Windows, uses PowerShell `Set-Clipboard` with UTF-8 stdin instead of `clip.exe`
 * so Chinese characters are preserved accurately.
 */
export async function copyToClipboard(
  text: string,
  options: { platform?: NodeJS.Platform; runCommand?: ClipboardCommandRunner } = {},
): Promise<{ ok: true; method: string } | { ok: false; error: string }> {
  const platform = options.platform ?? process.platform
  const runCommand = options.runCommand ?? defaultRunWithStdin

  const candidates: Array<{ method: string; command: string; args: string[] }> =
    platform === 'win32'
      ? [
          {
            method: 'PowerShell Set-Clipboard',
            command: 'powershell.exe',
            args: [
              '-NoProfile',
              '-NonInteractive',
              '-Command',
              '[Console]::InputEncoding = [System.Text.Encoding]::UTF8; Set-Clipboard -Value ([Console]::In.ReadToEnd())',
            ],
          },
        ]
      : platform === 'darwin'
        ? [{ method: 'pbcopy', command: 'pbcopy', args: [] }]
        : [
            { method: 'wl-copy', command: 'wl-copy', args: [] },
            { method: 'xclip', command: 'xclip', args: ['-selection', 'clipboard'] },
            { method: 'xsel', command: 'xsel', args: ['--clipboard', '--input'] },
          ]

  const errors: string[] = []
  for (const candidate of candidates) {
    try {
      await runCommand(candidate.command, candidate.args, text)
      return { ok: true, method: candidate.method }
    } catch (error) {
      errors.push(`${candidate.method}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  return {
    ok: false,
    error: errors.join('; ') || `Unsupported platform: ${platform}`,
  }
}

/** Execute requested clipboard / file export actions without aborting brief display. */
export async function executeExports(
  markdown: string,
  exportOptions: StandupExportOptions,
  runtimeOptions: {
    cwd?: string
    date?: Date
    platform?: NodeJS.Platform
    runClipboardCommand?: ClipboardCommandRunner
  } = {},
): Promise<StandupExportOutcome> {
  const outcome: StandupExportOutcome = {}

  if (exportOptions.copy) {
    outcome.copied = await copyToClipboard(markdown, {
      platform: runtimeOptions.platform,
      runCommand: runtimeOptions.runClipboardCommand,
    })
  }

  if (exportOptions.save) {
    outcome.saved = await saveStandupMarkdown(markdown, {
      cwd: runtimeOptions.cwd,
      filePath: exportOptions.savePath,
      date: runtimeOptions.date,
    })
  }

  return outcome
}
