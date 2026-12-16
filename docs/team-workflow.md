# 团队并行开发指南（C / D / E）

本仓库已按 `C -> D -> E` 数据流拆分好目录边界和共享契约（`src/types.ts`），三个人可以立刻在各自文件上并行开发，基本不会产生合并冲突。

## 1. 模块认领

| 角色 | 负责目录 / 文件 | 推荐分支 | 验收标准 |
| :--- | :--- | :--- | :--- |
| **人员 C**（数据采集） | `src/collector/index.ts` | `feat/collector` | 输出真实 `StandupCollectedData`（git commits、未提交文件、TODO、DSH 会话历史、非 git 兜底 warnings） |
| **人员 D**（生成引擎） | `src/generator/index.ts` | `feat/generator` | 消费 C 的数据，生成 `StandupResult`（进展归类、阻塞新鲜度标记、调用 DSH 模型润色、失败自动降级 `fallback`、单元测试） |
| **人员 E**（交互 / 展示 / 发布） | `src/presentation/*`、`README.md`、`docs/*`、`test/*`、`package.json`、`cordis.patch.yml` | `feat/presentation` | `/standup` 命令、`generate_standup` 工具、一屏排版、剪贴板复制、`.md` 导出、集成测试、GIF 录屏与发布准备 |

> 注意：`src/types.ts` 是公共契约文件，如需增改字段请先在群里同步再提 PR。

## 2. 真实链路与 Mock 演示模式

当前 `src/generator/index.ts` 已完成 `C -> D -> E` 真实数据链路合龙：
- 默认执行 `collectStandupData(ctx, options)` → `buildLocalReport(...)` → `summarizeCommits(...)`（失败时自动降级为 `sourceMode: 'fallback'`）→ `renderStandupMarkdown(...)`。
- 仍保留 `options.demo`（`/standup --demo normal|stale|empty|fallback`）指向 `createMockStandupResult`，方便在测试与演示中稳定回放各类边界状态。

## 3. 本地验证命令

每次提交修改前运行（同时会重新生成 `lib/` 构建产物）：

```bash
npm run check
```

该命令会依次执行 `typecheck`、`build` 和 `test`，与 GitHub Actions CI 完全一致。

## 4. 发布前检查清单（人员 E）

- [x] 用真实 Git 仓库 + 真实 DSH（`@deepseek-ai/dsh@0.3.0-rc.3`）运行时跑通加载、会话读取、模型润色、`/standup` 与 `generate_standup`
- [x] 验证边界场景：正常项目 / 过期阻塞 / 空 Git 仓库 / 非 Git 目录 / 模型超时与降级 / 插件卸载重装
- [x] 补全 `docs/ai-review-log.md` 中 C、D、E 三人的 AI 协作核查与修正记录（`#1`–`#5`）
- [x] 确认 `npm pack --dry-run` 包含 `lib/`、`cordis.patch.yml`、`README.md`、`LICENSE`，并已将 `lib/` 随仓库提交以支持 `dsh plugin add github:SchwarzDY/dsh-standup` 直装
- [ ] 在 GitHub 仓库主页 About → Topics 添加 `dsh-plugin` 标签
