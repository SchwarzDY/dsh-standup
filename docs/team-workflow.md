# 团队并行开发指南（C / D / E）

本仓库已按 `C -> D -> E` 数据流拆分好目录边界和共享契约（`src/types.ts`），三个人可以立刻在各自文件上并行开发，基本不会产生合并冲突。

## 1. 模块认领

| 角色 | 负责目录 / 文件 | 推荐分支 | 验收标准 |
| :--- | :--- | :--- | :--- |
| **人员 C**（数据采集） | `src/collector/index.ts` | `feat/collector` | 输出真实 `StandupCollectedData`（git commits、未提交文件、TODO、DSH 会话历史、非 git 兜底 warnings） |
| **人员 D**（生成引擎） | `src/generator/index.ts` | `feat/generator` | 消费 C 的数据，生成 `StandupResult`（进展归类、阻塞新鲜度标记、调用 DSH 模型润色、失败自动降级 `fallback`、单元测试） |
| **人员 E**（交互 / 展示 / 发布） | `src/presentation/*`、`README.md`、`docs/*`、`test/*`、`package.json`、`cordis.patch.yml` | `feat/presentation` | `/standup` 命令、`generate_standup` 工具、一屏排版、剪贴板复制、`.md` 导出、集成测试、GIF 录屏与发布准备 |

> 注意：`src/types.ts` 是公共契约文件，如需增改字段请先在群里同步再提 PR。

## 2. D 如何从 Mock 切换到真实链路

当前 `src/generator/index.ts` 为了让 E 先跑通全部交互与导出，默认委托给了 `createMockStandupResult('normal', options)`。

等 C 完成 `collectStandupData` 后，D 只需要在 `src/generator/index.ts` 中：
1. 保留 `if (options.demo !== undefined) return createMockStandupResult(options.demo, options)`（方便测试和答辩稳定回放）。
2. 将下方占位代码替换为：
   - 调用 `const collected = await collectStandupData(ctx, options)`
   - 归纳 `lastProgress` / `openBlockers` / `nextSteps` / `sources`
   - 调用 DSH 模型服务做润色（失败时捕获异常并置 `sourceMode: 'fallback'`）
   - 使用 `renderStandupMarkdown(...)` 生成最终 `markdown` 字段并返回。

## 3. 本地验证命令

每次提交 PR 前运行：

```bash
npm run check
```

该命令会依次执行 `typecheck`、`build` 和 `test`，与 GitHub Actions CI 完全一致。

## 4. 发布前检查清单（人员 E）

- [ ] 用真实 Git 仓库 + 真实 DSH 会话跑通 `/standup`、`/standup --copy`、`/standup --save`
- [ ] 验证 4 个边界场景：正常项目 / 过期阻塞 / 非 Git 目录 / 模型断网降级
- [ ] 录制 15~30 秒使用 GIF 放到 `assets/demo.gif` 并更新 `README.md`
- [ ] 补全 `docs/ai-review-log.md` 中三人的 AI 协作核查与修正记录
- [x] 确认 `npm pack --dry-run` 包含 `lib/`、`cordis.patch.yml`、`README.md`、`LICENSE`，并已将 `lib/` 随仓库提交以支持 `dsh plugin add github:SchwarzDY/dsh-standup` 直装
- [ ] 给 GitHub 仓库添加 topic：`dsh-plugin`
