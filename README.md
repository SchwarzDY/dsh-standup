# dsh-standup

**DeepSeek Harness (DSH) 每日开工简报插件** —— 打开项目 1 分钟内回答：“我上次做到哪了，现在先接什么？”

> 课程小组项目仓库：[`SchwarzDY/dsh-standup`](https://github.com/SchwarzDY/dsh-standup)

## 为什么做这个插件

隔天回到项目、跨项目切换，或临时接手队友进度时，往往需要同时翻 Git 提交、工作区未提交文件、TODO 注释和历史对话。`dsh-standup` 把这些分散信息整理成**一屏面向“接续工作”的短简报**，并明确标出**可能已过期的阻塞项**，而不是把昨天的一次报错直接当成今天仍然失败。

## 核心能力

- **双入口触发**：
  - 斜杠命令 `/standup`（基于 `@deepseek-ai/dsh-commands`，不污染模型对话上下文，也不自动弹窗打扰）
  - Agent 工具 `generate_standup`（基于 `@deepseek-ai/dsh-tools`，可直接自然语言提问“我上次做到哪了，现在先接什么？”）
- **一屏短简报结构**：
  - **上次做到哪了**：按新功能、Bug 修复、重构、文档等类别归纳已提交工作
  - **进行中事项**：未提交改动与待核对的会话线索
  - **尚未解决的问题**：为阻塞项打上 `[仍需处理]` / `[待确认]` / `[可能已过期]` 状态标记并附依据
  - **现在先接什么**：从变更文件中的 TODO/FIXME 注释提取计划（附文件和行号）；无注释时基于未解阻塞与未提交改动给出标注“（建议）”的恢复提示
  - **原始出处**：关联的 Commit、文件与会话标识，方便快速核查
- **一键导出**：
  - `--copy`：复制简报 Markdown 到系统剪贴板（Windows 下使用 UTF-8 PowerShell `Set-Clipboard`，避免中文乱码）
  - `--save [路径]`：导出为 `.md` 文件（默认 `standup-YYYY-MM-DD.md`）
- **审慎降级与轻量化**：非 Git 仓库、空仓库（0 commit）、无历史会话或模型不可用时均自动降级并明确提示，不编造进展；同时兼容 DSH `web` 与 `headless` profile，无需额外前端打包依赖。

## 输出示例

在项目目录中执行 `/standup --save` 后的典型输出：

```markdown
# 开工简报 · 2026-12-16

> 工作区：`/workspace/dsh-standup` · 模式：实时采集

## 上次做到哪了（完成事项）
- 模型摘要：已完成数据采集层、简报生成与模型润色，以及斜杠命令与导出链路整合。
- **新功能**：generate standup reports from collected evidence（99a39a5）；gather git and DSH session evidence（26b1176）
- **Bug 修复**：resolve DSH session cwd, collector/generator edge cases, and ship lib for GitHub install（14d1cab）

## 进行中事项
- 未提交修改：src/presentation/formatter.ts
- 会话线索（待核对）：确认非 Git 目录与空仓库边界提示格式

## 尚未解决的问题
- **[可能已过期]** 工具 test 失败：src/collector/git.ts 空仓库报错
  - 依据：失败后提交 14d1cab 修改了相关文件，需要复验。

## 现在先接什么
1. 补充多轮会话的回归测试（src/presentation/formatter.ts:42）

## 原始出处
- Commit `14d1cabe8a7805fd2954a7773eedc1dec732d8ac` — fix: resolve DSH session cwd, collector/generator edge cases, and ship lib for GitHub install
- Commit `99a39a524907b8c7bf65915b1cd9a86f9f68cd93` — feat: generate standup reports from collected evidence
- 文件 `src/presentation/formatter.ts` — 未提交修改
- 会话 `session-8706f7af#8` — 2026-12-16T11:20:57.967Z · 确认非 Git 目录与空仓库边界提示格式

---
- 文件导出：已保存至 `/workspace/dsh-standup/standup-2026-12-16.md`
```

## 安装方式

要求：`Node.js >= 20`，DeepSeek Harness (`@deepseek-ai/dsh`) `>= 0.2.0-rc.1`。

```bash
# 直接从 GitHub 安装到 DSH web profile（仓库已包含预编译 lib/ 产物）
dsh plugin --profile web add github:SchwarzDY/dsh-standup

# 或发布到 npm 后直接安装
dsh plugin --profile web add dsh-standup
```

安装完成后重启 `dsh web` 即可生效。

## 使用说明

在 DSH 聊天框输入 `/standup`：

```text
/standup                              # 生成当前工作区的开工简报（默认回溯最近 3 天）
/standup --days 1                     # 开发日报，回溯最近 24 小时
/standup --days 7 --save              # 开发周报，回溯最近 7 天并导出
/standup --copy                       # 生成并复制到剪贴板
/standup --save                       # 生成并保存为 standup-YYYY-MM-DD.md
/standup --save notes/standup.md      # 生成并保存到指定路径
/standup --demo stale                 # 使用内置 Mock 场景预览（normal | stale | empty | fallback）
/standup --help                       # 查看命令帮助
```

有近期提交且当前 Agent 已选择模型时，插件会把提交标题交给 DSH 模型生成一段摘要。模型不可用时仍会输出本地分类、进行中事项、计划和出处。

或者直接对 DSH Agent 说：
- “帮我生成今天的开工简报”
- “我上次做到哪了？现在先接什么？顺便把简报保存成 md 文件”

## 项目架构与三人分工

本项目基于 DSH 官方 **Cordis** 插件架构（`cordis.patch.yml` + `package.json` `dsh.bundle` + ESM/TypeScript），按数据流清晰拆分为三个互不冲突的模块：

```text
src/
├── types.ts                  # 共享数据契约与端口接口 (零外部依赖)
├── pipeline.ts               # 装配编排层 (串联 collector -> generator -> formatter，支持 DI)
├── index.ts                  # Cordis 插件入口 (name / inject / apply 与生命周期清理)
├── collector/                # [人员 C] Git 日志、工作区变更、DSH 会话历史采集（仅依赖 types.ts）
│   ├── index.ts
│   ├── git.ts
│   └── session.ts
├── generator/                # [人员 D] 进展归纳、阻塞新鲜度校验、模型摘要润色（仅依赖 types.ts）
│   ├── index.ts
│   ├── report.ts             # 基于采集数据生成结构化简报草稿 (StandupDraft)
│   ├── model.ts              # 通过最小流端口调用 DSH 模型润色提交摘要
│   └── mock.ts               # 内置 4 种 Mock 演示场景，支持并行开发与答辩回放
└── presentation/             # [人员 E] /standup 命令、Tool 封装、格式化渲染与导出（仅依赖 types.ts）
    ├── args.ts
    ├── command.ts
    ├── exporter.ts
    ├── formatter.ts
    ├── tool.ts
    └── workspace.ts          # 从 DSH Agent (`agent.session.header.cwd`) 解析当前工作区
```

详细协作步骤与分支约定见 [docs/team-workflow.md](./docs/team-workflow.md)，AI 协作过程中的检查与修正记录见 [docs/ai-review-log.md](./docs/ai-review-log.md)。

## 本地开发与验证

```bash
npm install
npm run typecheck   # TypeScript 类型检查
npm run build       # 编译到 lib/
npm test            # 运行全部单元测试与插件契约测试
npm run check       # 一键执行 typecheck + build + test
```

## License

[MIT](./LICENSE) © 2026 SchwarzDY and `dsh-standup` contributors
