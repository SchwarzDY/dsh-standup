/**
 * [Person E — Presentation Layer: One-Screen Markdown Formatter]
 */

import type {
  BlockerStatus,
  StandupBlocker,
  StandupExportOutcome,
  StandupResult,
  StandupSource,
} from '../types.ts'

const BLOCKER_STATUS_LABELS: Record<BlockerStatus, string> = {
  active: '仍需处理',
  'needs-confirmation': '待确认',
  'possibly-stale': '可能已过期',
}

const SOURCE_KIND_LABELS: Record<StandupSource['kind'], string> = {
  commit: 'Commit',
  session: '会话',
  file: '文件',
}

const MODE_LABELS: Record<StandupResult['sourceMode'], string> = {
  live: '实时采集',
  fallback: '本地降级（未使用模型摘要）',
  mock: 'Mock 演示数据',
}

function formatBlocker(blocker: StandupBlocker): string {
  const tag = BLOCKER_STATUS_LABELS[blocker.status]
  const base = `- **[${tag}]** ${blocker.summary}`
  if (!blocker.evidence) return base
  return `${base}\n  - 依据：${blocker.evidence}`
}

function formatSource(source: StandupSource): string {
  const kind = SOURCE_KIND_LABELS[source.kind]
  return `- ${kind} ${codeSpan(source.ref)} — ${source.label}`
}

function codeSpan(value: string): string {
  const line = value.replace(/[\r\n]/gu, ' ')
  if (!line.includes('`')) return `\`${line}\``
  const fence = '`'.repeat(Math.max(...(line.match(/`+/gu) ?? []).map(ticks => ticks.length)) + 1)
  return `${fence} ${line} ${fence}`
}

/**
 * Render a `StandupResult` (without `markdown`) into a concise, one-screen Markdown brief
 * focused on "how to resume work right now".
 */
export function renderStandupMarkdown(result: Omit<StandupResult, 'markdown'>): string {
  const lines: string[] = [
    `# ${result.title}`,
    '',
    `> 工作区：${codeSpan(result.workspace)} · 模式：${MODE_LABELS[result.sourceMode]}`,
  ]

  if (result.warnings.length > 0) {
    lines.push('')
    for (const warning of result.warnings) {
      lines.push(`> ⚠️ ${warning}`)
    }
  }

  lines.push('', result.sections.inProgress ? '## 上次做到哪了（完成事项）' : '## 上次做到哪了')
  if (result.sections.lastProgress.length === 0) {
    lines.push(result.sections.inProgress ? '- 所选时段没有可确认的完成事项。' : '- 暂未检测到最近一次提交或会话进展。')
  } else {
    for (const item of result.sections.lastProgress) {
      lines.push(`- ${item}`)
    }
  }

  if (result.sections.inProgress) {
    lines.push('', '## 进行中事项')
    const items = result.sections.inProgress.map(item => `- ${item}`)
    lines.push(...(items.length ? items : ['- 暂无未提交改动或近期会话线索。']))
  }

  lines.push('', '## 尚未解决的问题')
  if (result.sections.openBlockers.length === 0) {
    lines.push('- 暂未发现明确的未解阻塞。')
  } else {
    for (const blocker of result.sections.openBlockers) {
      lines.push(formatBlocker(blocker))
    }
  }

  const planLabel = result.period === 'daily' ? '（明日计划）' : result.period === 'weekly' ? '（下周计划）' : ''
  lines.push('', `## 现在先接什么${planLabel}`)
  if (result.sections.nextSteps.length === 0) {
    lines.push('- 暂无自动推荐的下一步，请根据当前任务列表继续推进。')
  } else {
    result.sections.nextSteps.forEach((step, index) => {
      lines.push(`${index + 1}. ${step}`)
    })
  }

  if (result.sections.sources.length > 0) {
    lines.push('', '## 原始出处')
    for (const source of result.sections.sources) {
      lines.push(formatSource(source))
    }
  }

  return lines.join('\n')
}

/** Format a compact status footer describing clipboard copy / `.md` save outcomes. */
export function formatExportFooter(outcome: StandupExportOutcome): string {
  const lines: string[] = []
  if (outcome.copied) {
    if (outcome.copied.ok) {
      lines.push(`- 剪贴板：已复制简报 Markdown${outcome.copied.method ? ` (${outcome.copied.method})` : ''}`)
    } else {
      lines.push(`- 剪贴板：复制失败（${outcome.copied.error ?? '未知原因'}）`)
    }
  }
  if (outcome.saved) {
    if (outcome.saved.ok && outcome.saved.filePath) {
      lines.push(`- 文件导出：已保存至 ${codeSpan(outcome.saved.filePath)}`)
    } else {
      lines.push(`- 文件导出：保存失败（${outcome.saved.error ?? '未知原因'}）`)
    }
  }
  if (lines.length === 0) return ''
  return `\n\n---\n${lines.join('\n')}`
}
