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
