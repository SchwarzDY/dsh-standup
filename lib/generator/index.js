import { collectStandupData } from "../collector/index.js";
import { renderStandupMarkdown } from "../presentation/formatter.js";
import { createMockStandupResult } from "./mock.js";
import { summarizeCommits } from "./model.js";
import { buildLocalReport, inlineText } from "./report.js";
/** Produce a report from collector data without depending on a live Git workspace. */
export async function generateStandupFromData(data, options = {}, ctx) {
    options.signal?.throwIfAborted();
    const report = buildLocalReport(data, options.days);
    if (data.commits.length > 0) {
        try {
            const summary = await summarizeCommits(ctx, data.commits, options);
            options.signal?.throwIfAborted();
            report.sections.lastProgress.unshift(`模型摘要：${inlineText(summary, 300)}`);
        }
        catch {
            options.signal?.throwIfAborted();
            report.sourceMode = 'fallback';
            report.warnings.push('DSH 模型摘要不可用，已根据本地证据生成简报。');
        }
    }
    return { ...report, markdown: renderStandupMarkdown(report) };
}
export async function generateStandup(ctx, options = {}) {
    options.signal?.throwIfAborted();
    if (options.demo !== undefined) {
        return createMockStandupResult(options.demo, options);
    }
    return generateStandupFromData(await collectStandupData(ctx, options), options, ctx);
}
