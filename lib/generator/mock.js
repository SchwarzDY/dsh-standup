/**
 * Deterministic mock standup briefs for Person E's parallel UI/command development
 * and course demo scenarios.
 *
 * Scenarios:
 * - `normal`:   Typical next-day resume with commits, uncommitted file, and clear next steps.
 * - `stale`:    Demonstrates freshness labeling (distinguishing active vs possibly-stale blockers).
 * - `empty`:    Non-git directory or no recent commits/sessions.
 * - `fallback`: LLM summarization unavailable, degraded to local git/file facts.
 */
import { renderStandupMarkdown } from "../presentation/formatter.js";
function formatDateTag(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}
export function createMockStandupResult(scenario = 'normal', options = {}) {
    const now = new Date();
    const dateTag = formatDateTag(now);
    const workspace = options.cwd ?? process.cwd();
    if (scenario === 'empty') {
        const base = {
            title: `开工简报 · ${dateTag}`,
            generatedAt: now.toISOString(),
            workspace,
            sourceMode: 'mock',
            sections: {
                lastProgress: [],
                openBlockers: [],
                nextSteps: [
                    '确认当前目录是否为目标项目根目录（可切换至 Git 仓库后再运行 `/standup`）。',
                    '若为新开项目，可先明确今日首个可验证的小目标。',
                ],
                sources: [],
            },
            warnings: [
                '当前目录未检测到 Git 仓库，也未找到近期 DSH 会话记录（Mock 演示场景: empty）。',
            ],
        };
        return { ...base, markdown: renderStandupMarkdown(base) };
    }
    if (scenario === 'fallback') {
        const base = {
            title: `开工简报 · ${dateTag}`,
            generatedAt: now.toISOString(),
            workspace,
            sourceMode: 'fallback',
            sections: {
                lastProgress: [
                    '最近一次提交 `a1b2c3d`：feat(collector): parse git log and working tree status。',
                    '工作区仍有 1 个未提交文件：`src/generator/index.ts`。',
                ],
                openBlockers: [
                    {
                        summary: '模型摘要接口调用超时，未能提炼会话讨论中的隐含决策。',
                        status: 'needs-confirmation',
                        evidence: '已自动降级为纯本地 Git 与文件变更摘要，建议核对最近一次会话原文。',
                    },
                ],
                nextSteps: [
                    '检查未提交的 `src/generator/index.ts` 改动并运行 `npm test`。',
                    '检查模型服务配置或网络连通性后再重试摘要润色。',
                ],
                sources: [
                    { kind: 'commit', ref: 'a1b2c3d', label: 'feat(collector): parse git log and working tree status' },
                    { kind: 'file', ref: 'src/generator/index.ts', label: '未提交修改 (modified)' },
                ],
            },
            warnings: [
                'DSH 模型摘要不可用，已自动降级为基于本地 Git 事实生成的简报（Mock 演示场景: fallback）。',
            ],
        };
        return { ...base, markdown: renderStandupMarkdown(base) };
    }
    if (scenario === 'stale') {
        const base = {
            title: `开工简报 · ${dateTag}`,
            generatedAt: now.toISOString(),
            workspace,
            sourceMode: 'mock',
            sections: {
                lastProgress: [
                    '完成了 `/standup` 命令注册与 Markdown 导出逻辑（`src/presentation/command.ts`、`src/presentation/exporter.ts`）。',
                    '工作区存在未提交改动：`src/presentation/formatter.ts`（正在调整阻塞项的过期提示格式）。',
                ],
                openBlockers: [
                    {
                        summary: '昨晚构建时 `tsconfig.json` 出现类型解析报错。',
                        status: 'possibly-stale',
                        evidence: '之后已有新提交 `f4e5d6c` 修改了 `tsconfig.json`，该报错可能已解决，请重新运行 `npm run typecheck` 确认。',
                    },
                    {
                        summary: '会话历史读取仍待接入真实 DSH session API。',
                        status: 'active',
                        evidence: '`src/collector/index.ts` 中仍存在对应 TODO 占位。',
                    },
                ],
                nextSteps: [
                    '运行 `npm run check` 验证昨晚的类型报错是否已彻底消除。',
                    '与人员 C 对接 `collectStandupData` 的会话历史返回字段。',
                ],
                sources: [
                    { kind: 'commit', ref: 'f4e5d6c', label: 'fix(build): align tsconfig moduleResolution with bundler' },
                    { kind: 'file', ref: 'src/presentation/formatter.ts', label: '未提交修改 (modified)' },
                    { kind: 'session', ref: 'session-yesterday-01', label: '昨晚 22:15 会话 · 排查 tsconfig 编译问题' },
                ],
            },
            warnings: [
                '当前使用 Mock 演示数据（scenario=stale）；带“[可能已过期]”标记的阻塞仅供核查，不代表今天必然失败。',
            ],
        };
        return { ...base, markdown: renderStandupMarkdown(base) };
    }
    // Default: `normal`
    const base = {
        title: `开工简报 · ${dateTag}`,
        generatedAt: now.toISOString(),
        workspace,
        sourceMode: 'mock',
        sections: {
            lastProgress: [
                '搭建了 `dsh-standup` 插件骨架、共享类型契约（`src/types.ts`）与 `/standup` 命令入口。',
                '实现了开工简报一屏格式化渲染与 `.md` 文件导出 / 剪贴板复制能力。',
            ],
            openBlockers: [
                {
                    summary: '数据采集层（C）与简报生成引擎（D）尚未合并真实实现。',
                    status: 'needs-confirmation',
                    evidence: '当前展示为 Mock 示例数据，待 `feat/collector` 与 `feat/generator` 合入后自动切换为真实数据。',
                },
            ],
            nextSteps: [
                '人员 C 在 `src/collector/index.ts` 中接入真实 Git 日志、工作区状态与 DSH 会话采集。',
                '人员 D 在 `src/generator/index.ts` 中接入进展归纳、阻塞新鲜度校验与模型润色。',
                '人员 E 在 DSH 本地加载插件并补充 README 真实使用 GIF。',
            ],
            sources: [
                { kind: 'file', ref: 'src/types.ts', label: '团队共享数据契约 (C -> D -> E)' },
                { kind: 'file', ref: 'src/presentation/command.ts', label: '`/standup` 命令注册与交互' },
                { kind: 'file', ref: 'src/presentation/exporter.ts', label: '剪贴板复制与 `.md` 导出' },
            ],
        },
        warnings: [
            '当前返回 Mock 演示简报（C/D 真实模块尚未合入）；可使用 `/standup --demo stale|empty|fallback` 预览其他边界状态。',
        ],
    };
    return { ...base, markdown: renderStandupMarkdown(base) };
}
