# AI 协作检查与修正记录（AI Collaboration Audit Log）

> 课程交付要求：**记录 AI 协作过程中的检查与修正**。
> 请 C、D、E 三位成员在 Vibe Coding 过程中，每当发现 AI 生成的代码或方案出现 **API 幻觉、架构误判、边界遗漏、平台兼容性坑或联调问题** 时，按下方模板追加一条记录。

---

## 记录模板

```markdown
### #N [YYYY-MM-DD] 简短标题（记录人：C/D/E）
- **阶段 / 模块**：如 骨架初始化 / 数据采集 / 简报生成 / 导出交互
- **AI 原本的做法或假设**：AI 生成了什么代码或提出了什么方案
- **人工检查发现的问题**：如何发现问题（如读参考插件源码、运行报错、实测异常）
- **修正方案**：最终改成了什么，以及验证结果
```

---

## 已记录条目

### #1 [2026-12-12] 纠正插件架构：DSH 是 Cordis 架构而非 VS Code 扩展架构（记录人：E）
- **阶段 / 模块**：项目初始化 / 插件骨架与清单配置
- **AI / 任务书原本的假设**：课程任务说明沿用了类似 VS Code 扩展的描述（`package.json` 含 `contributes`、入口导出 `activate/deactivate`）。若直接按此让 AI 生成骨架，插件将无法被 DeepSeek Harness 加载。
- **人工检查发现的问题**：拉取并对照真实 DSH 插件源码（`awesome-dsh-plugin/dsh-find-plugin`、`omdsh-dev/dsh-mnemon`）以及 `@deepseek-ai/dsh@0.2.2-rc.5` 官方 npm 包类型声明后，确认 DSH 底层采用 **Cordis** 插件架构：
  1. 插件清单声明在 `package.json` 的 `dsh.bundle.patch` 字段中，指向 `cordis.patch.yml`；
  2. 插件入口为 ESM 模块，导出 `name`、`inject` 和 `apply(ctx)`；
  3. 斜杠命令通过 `@deepseek-ai/dsh-commands` 的 `ctx.commands.register(...)` 注册，Agent 工具通过 `@deepseek-ai/dsh-tools` 的 `ctx.tools.register(defineTool(...))` 注册。
- **修正方案**：按真实 Cordis 规范初始化 `package.json`、`cordis.patch.yml` 和 `src/index.ts`，并安装 `@deepseek-ai/cordis`、`@deepseek-ai/dsh-commands`、`@deepseek-ai/dsh-tools` 精确类型定义完成编译校验。

### #2 [2026-12-12] 规避 DSH prerelease 依赖匹配陷阱与 Windows 剪贴板中文乱码（记录人：E）
- **阶段 / 模块**：依赖兼容性与导出模块（`package.json`、`src/presentation/exporter.ts`）
- **AI 常见默认写法**：
  1. `peerDependencies` 只写单个 prerelease 版本如 `^0.2.0-rc.1`；
  2. Windows 复制到剪贴板直接调用 `clip.exe`。
- **人工检查发现的问题**：
  1. 查阅 `dsh-find-plugin/scripts/check-peer-range.mjs` 后发现，node-semver 中 prerelease 范围不会跨 `major.minor.patch` 匹配（`^0.2.0-rc.1` 无法匹配 `0.2.2-rc.5`），容易导致安装失败；
  2. Windows `clip.exe` 默认按系统 OEM 编码读取 stdin，直接管道传入 UTF-8 中文简报会出现乱码。
- **修正方案**：
  1. 在 `package.json` 中显式覆盖当前 `0.2.x` 与 `0.3.0-rc.1` 主机版本线，并将 `@deepseek-ai/dsh-commands` 设为可选 `peerDependenciesMeta` + `ctx.inject(['commands'], ...)` 条件挂载，兼顾 `web` 与 `headless` profile；
  2. Windows 剪贴板导出改用 PowerShell `Set-Clipboard` 并显式设置 `[Console]::InputEncoding = [System.Text.Encoding]::UTF8`，同时提供单测注入点验证。

### #3 [2026-12-14] 核对模型流的终止状态（成员 D 模块）

- 初步设计把模型调用表示为一次返回字符串的请求。对照锁定版本 `@deepseek-ai/dsh-llm@0.2.2-rc.5` 和 `@deepseek-ai/dsh-agent` 的类型声明后，确认模型路由来自 `agent.model.current()`，而 `ctx.llm.stream()` 返回增量文本与终止状态。
- 将模型调用限制为提交标题润色。只有终止状态为 `stop` 且有文本时才展示摘要。缺少服务、超时、异常终止或空输出时保留本地 Markdown，并标明已降级。
- 用模拟模型流验证成功、部分输出后失败、空输出、超时与取消。用临时 Git 仓库验证日报和周报的时间范围及命令传入的模型路由。

### #4 [2026-12-16] 联调审查修复：真实会话目录解析、空 Git 仓库边界、推理模型预算与 GitHub 直装产物（记录人：E）
- **阶段 / 模块**：C + D + E 合并后全链路审查与集成测试（`src/presentation/`、`src/collector/git.ts`、`src/generator/model.ts`、`src/generator/report.ts`、`.gitignore`）
- **原本的实现问题**：
  1. 早期交互层猜测工作区在 `agent.cwd`，`tool.ts` 直接使用 `process.cwd()`；
  2. `src/collector/git.ts` 将 `git log` 与 `git status`/TODO 扫描放在同一个 `try/catch` 内，新初始化 0 commit 仓库会因 `git log` 报错跳过工作区状态，且未关闭 `core.quotepath` 导致中文文件名被八进制转义；
  3. `src/generator/model.ts` 设定的 `maxTokens: 384` 与 `8_000ms` 超时对推理模型偏紧；未传 `--days` 时默认拉取 30 天记录，且无 TODO 注释时“现在先接什么”为空；
  4. `.gitignore` 忽略了 `lib/` 且未配置构建生命周期，按 README 执行 `dsh plugin add github:SchwarzDY/dsh-standup` 会因缺少 `lib/index.js` 失败。
- **人工检查发现的问题**：对照 `@deepseek-ai/dsh-agent`、`@deepseek-ai/dsh-session`、`@deepseek-ai/dsh-session-query@0.2.2-rc.5` 真实类型定义以及 `dsh-find-plugin` 的仓库发布结构逐项核查后定位出以上 4 类联调隐患。
- **修正方案**：
  1. 新增 `src/presentation/workspace.ts`，统一从 `agent.session.header.cwd` 读取真实会话工作区并接入 `/standup` 与 `generate_standup`；
  2. 拆分 `git.ts` 中 `branch`/`log`/`status+todos` 的错误处理，先用 `git rev-parse --verify HEAD` 判断空仓库，并增加 `-c core.quotepath=false`；默认回溯收窄为 3 天；
  3. 放宽模型摘要至 `maxTokens: 1024`、`15_000ms` 并在中止时关闭流迭代器；在无 TODO 时补充带“（建议）”标记的兜底建议，去重非 Git 重复告警，保留 `snake_case` 路径可读性；
  4. 取消 `.gitignore` 对 `lib/` 的忽略并随源码提交构建产物，补充覆盖上述全部场景的单元测试与 C+D+E 端到端集成测试。

### #5 [2026-12-16] 将会话采集占位实现接入真实 DSH 接口（记录人：C）
- **阶段 / 模块**：数据采集层（`src/collector/index.ts`、`src/collector/session.ts`、`src/types.ts`）
- **AI 原本的做法或假设**：初版采集骨架虽然接收 `_ctx`，仍固定返回 `sessions: []`，并用“尚未接入”的警告占位。若直接交给简报生成层，昨天的对话和失败命令都没有可追溯的来源。
- **人工检查发现的问题**：检查占位代码，并对照 DSH 的 `sessionQuery.listSessions()`、`readSession()` 与 `@deepseek-ai/dsh-session` 的 `SessionEventMap` 后，确认会话必须按 `header.cwd` 关联工作区、排除 `origin: 'subagent'`；用户消息、助手消息和失败的工具结果位于不同事件字段，工具失败还需通过 `callId` 关联原调用。历史失败只能作为证据，不能直接断言它仍是今天的阻碍。
- **修正方案**：新增独立的 `session.ts`，通过 Cordis 的 `ctx.get('sessionQuery')` 读取会话；筛选同工作区会话并提取文本与失败工具结果。片段保留 `sessionId`、事件序号 `seq` 和 `kind`，供后续生成层引用原始证据；服务缺失或单条会话读取失败时返回 `warnings`，并限制读取数量与片段长度。补充模拟 `sessionQuery` 的测试，覆盖工作区筛选、失败工具关联和事件序号。

### #6 [2026-12-17] 模块边界审计与装配层解耦重构（记录人：E）
- **阶段 / 模块**：架构复盘与全仓库解耦重构（`src/types.ts`、`src/pipeline.ts`、`src/collector/`、`src/generator/`、`src/presentation/`、`test/architecture.test.mjs`）
- **原本的实现问题**：
  1. `src/generator/index.ts` 与 `src/generator/mock.ts` 为生成 `markdown` 字段反向 `import` 了展示层 `src/presentation/formatter.ts`；
  2. `src/generator/index.ts` 直接 `import` 了 `src/collector/index.ts`，使领域生成模块兼任了端到端编排；
  3. `src/collector/session.ts` 与 `src/generator/model.ts` 直接依赖 `@deepseek-ai/cordis` 的 `Context` 类型。
- **人工检查发现的问题**：遍历扫描 `src/` 全部 14 个源文件的 `import` 依赖图后发现上述跨层与宿主耦合点。
- **修正方案**：
  1. 在 `src/types.ts` 中抽离 `ServiceLookup`、`StandupDraft`、`StandupCollector`、`StandupRenderer` 端口契约，令 `collector/` 和 `generator/` 彻底脱离 `@deepseek-ai/cordis` 及彼此依赖；
  2. 新增装配编排层 `src/pipeline.ts`（提供可依赖注入的 `createStandupPipeline`），由 `pipeline.ts` 与 `src/index.ts` 统一串联 `collector → generator → formatter`；
  3. 新增自动化架构守卫测试 `test/architecture.test.mjs`，持续断言三大业务目录零横向 `import`、`types.ts` 零外部依赖及装配层可替换注入。
