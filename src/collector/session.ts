import path from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type { CollectedSessionSnippet } from '../types.ts'

interface EventRecord { type: string; seq: number; time: number; data: any }
interface SessionRecord { header: { id: string; cwd?: string; createdAt: number; origin?: string } }
interface SessionQuery {
  listSessions(signal?: AbortSignal): Promise<SessionRecord[]>
  readSession(id: string): Promise<{ events: EventRecord[] }>
}

const MAX_SESSIONS = 50
const MAX_SNIPPETS = 200
const MAX_TEXT = 600

function sameWorkspace(a?: string, b?: string): boolean {
  if (!a || !b) return false
  const left = path.resolve(a)
  const right = path.resolve(b)
  return process.platform === 'win32' ? left.toLowerCase() === right.toLowerCase() : left === right
}

function textOf(message: any): string {
  const content = message?.content
  if (!Array.isArray(content)) return ''
  return content.filter((block: any) => block?.type === 'text').map((block: any) => block.text).join('\n').slice(0, MAX_TEXT)
}

/** Pure projection: keep the exact DSH event sequence for later source navigation. */
export function projectSessionEvents(sessionId: string, events: EventRecord[], from: number): CollectedSessionSnippet[] {
  const snippets: CollectedSessionSnippet[] = []
  const calls = new Map<string, { name: string; arguments: string }>()
  for (const event of events) {
    if (event.type === 'tool/call') {
      calls.set(String(event.data?.callId), {
        name: String(event.data?.name ?? 'tool'), arguments: String(event.data?.arguments ?? '').slice(0, 300),
      })
    }
    if (!Number.isFinite(event.time) || event.time < from) continue
    let role: CollectedSessionSnippet['role'] | undefined
    let excerpt = ''
    let kind: CollectedSessionSnippet['kind'] = 'message'
    if (event.type === 'user/message' && event.data?.source?.kind === 'user') {
      role = 'user'
      excerpt = textOf(event.data)
    } else if (event.type === 'assistant/message') {
      role = 'assistant'
      excerpt = textOf(event.data?.message)
    } else if (event.type === 'tool/result' && event.data?.message?.isError) {
      role = 'system'
      kind = 'tool-failure'
      const callId = String(event.data.message.toolCallId ?? event.data.message.source?.callId)
      const call = calls.get(callId)
      const detail = String(event.data.error?.reason ?? textOf(event.data.message))
      excerpt = `工具 ${call?.name ?? 'unknown'} 失败${call?.arguments ? ` (${call.arguments})` : ''}：${detail}`.slice(0, MAX_TEXT)
    }
    if (role && excerpt) snippets.push({ sessionId, timestamp: new Date(event.time).toISOString(), role, excerpt, seq: event.seq, kind })
  }
  return snippets
}

export interface SessionCollection { sessions: CollectedSessionSnippet[]; warnings: string[] }

/** Use the public sessionQuery service; do not inspect DSH persistence files. */
export async function collectSessions(ctx: Context | undefined, workspace: string, from: number, signal?: AbortSignal): Promise<SessionCollection> {
  const result: SessionCollection = { sessions: [], warnings: [] }
  const query = (ctx as unknown as { get?: (name: string) => unknown } | undefined)?.get?.('sessionQuery') as SessionQuery | undefined
  if (!query || typeof query.listSessions !== 'function' || typeof query.readSession !== 'function') {
    result.warnings.push('DSH sessionQuery 服务不可用，已跳过历史会话。')
    return result
  }
  try {
    const records = await query.listSessions(signal)
    const matches = records.filter(record => sameWorkspace(record.header?.cwd, workspace) && record.header?.origin !== 'subagent')
    if (matches.length > MAX_SESSIONS) result.warnings.push(`仅检查最近 ${MAX_SESSIONS} 个同工作区会话。`)
    for (const record of matches.slice(0, MAX_SESSIONS)) {
      signal?.throwIfAborted()
      const id = String(record.header.id)
      try {
        const snapshot = await query.readSession(record.header.id)
        result.sessions.push(...projectSessionEvents(id, snapshot.events, from))
      } catch (error) {
        result.warnings.push(`会话 ${id} 读取失败：${String(error instanceof Error ? error.message : error)}`)
      }
    }
    result.sessions.sort((a, b) => b.timestamp.localeCompare(a.timestamp)
      || (a.sessionId === b.sessionId ? (b.seq ?? 0) - (a.seq ?? 0) : a.sessionId.localeCompare(b.sessionId)))
    if (result.sessions.length > MAX_SNIPPETS) result.warnings.push(`仅保留最近 ${MAX_SNIPPETS} 条会话片段。`)
    result.sessions.length = Math.min(result.sessions.length, MAX_SNIPPETS)
  } catch (error) {
    result.warnings.push(`会话列表读取失败：${String(error instanceof Error ? error.message : error)}`)
  }
  return result
}
