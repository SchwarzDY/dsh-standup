const DAY_MS = 86_400_000;
const CATEGORIES = ['新功能', 'Bug 修复', '重构', '文档', '测试', '构建与维护', '其他'];
const COMMIT_TYPES = new Map([
    ['feat', '新功能'], ['fix', 'Bug 修复'], ['revert', 'Bug 修复'],
    ['refactor', '重构'], ['perf', '重构'], ['style', '重构'], ['docs', '文档'],
    ['test', '测试'], ['build', '构建与维护'], ['ci', '构建与维护'], ['chore', '构建与维护'],
]);
const FILE_STATUS = {
    modified: '修改', added: '新增', deleted: '删除', renamed: '重命名', untracked: '未跟踪',
};
function excerpt(value, maxLength) {
    const line = value.replace(/\s+/gu, ' ').trim();
    return line.length > maxLength ? `${line.slice(0, maxLength - 1)}…` : line;
}
/** Report evidence is displayed as plain inline text, even if it contains Markdown. */
export function inlineText(value, maxLength = 180) {
    // Keep intraword underscores (e.g. `src/user_auth.ts`) readable while still escaping
    // word-boundary underscores (`_italic_`) and other Markdown control characters.
    return excerpt(value, maxLength).replace(/[\\`*~[\]<>!&]|(?<!\w)_|_(?!\w)/gu, '\\$&');
}
function categorize(commit) {
    const subject = excerpt(commit.subject, 180) || '无提交说明';
    const conventional = /^([a-z]+)(?:\([^()]+\))?!?:\s*(.+)$/iu.exec(subject);
    const known = conventional && COMMIT_TYPES.get(conventional[1].toLowerCase());
    if (known && conventional)
        return { category: known, subject: conventional[2] };
    if (/^(?:修复|纠正|回退|(?:fix(?:ed)?|resolve|revert|hotfix)\b)/iu.test(subject))
        return { category: 'Bug 修复', subject };
    if (/^(?:重构|优化|(?:refactor|simplify|optimi[sz]e)\b)/iu.test(subject))
        return { category: '重构', subject };
    if (/^(?:文档|文档更新|(?:docs?|document)\b)/iu.test(subject))
        return { category: '文档', subject };
    if (commit.filesChanged.length > 0 && commit.filesChanged.every(file => /(?:^|[\\/])docs?[\\/]|\.(?:md|mdx|rst|adoc)$/iu.test(file)))
        return { category: '文档', subject };
    if (commit.filesChanged.length > 0 && commit.filesChanged.every(file => /(?:^|[\\/])(?:tests?|__tests__)[\\/]|\.(?:spec|test)\.[^/\\]+$/iu.test(file)))
        return { category: '测试', subject };
    if (/^(?:新增|添加|实现|支持|(?:add|implement|introduce)\b)/iu.test(subject))
        return { category: '新功能', subject };
    return { category: '其他', subject };
}
function sessionSource(session) {
    const ref = session.seq === undefined ? session.sessionId : `${session.sessionId}#${session.seq}`;
    return { kind: 'session', ref, label: inlineText(`${session.timestamp} · ${session.excerpt}`, 100) };
}
function commitSource(commit) {
    return { kind: 'commit', ref: commit.hash, label: inlineText(commit.subject, 100) };
}
function mentionsFile(excerpt, file) {
    const normalized = file.replaceAll('\\', '/');
    if (!normalized)
        return false;
    const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
    return new RegExp(`(?<![\\w./-])${escaped}(?![\\w./-])`, 'u').test(excerpt.replaceAll('\\', '/'));
}
function dateTag(value) {
    const parsed = new Date(value);
    const date = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}
export function buildLocalReport(data, days) {
    const period = days === 1 ? 'daily' : days === 7 ? 'weekly' : undefined;
    const titleLabel = period === 'daily' ? '开发日报' : period === 'weekly' ? '开发周报' : '开工简报';
    const grouped = new Map();
    const sources = new Map();
    const addSource = (source) => sources.set(`${source.kind}:${source.ref}`, source);
    const commits = [...data.commits].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    const sessions = [...data.sessions].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp) || (b.seq ?? 0) - (a.seq ?? 0));
    for (const commit of commits) {
        const { category, subject } = categorize(commit);
        const items = grouped.get(category) ?? [];
        items.push(`${inlineText(subject, 90)}（${inlineText(commit.shortHash, 12)}）`);
        if (items.length <= 3)
            addSource(commitSource(commit));
        grouped.set(category, items);
    }
    const lastProgress = CATEGORIES.flatMap(category => {
        const items = grouped.get(category);
        if (!items)
            return [];
        const extra = items.length > 3 ? ` 等 ${items.length} 项` : '';
        return [`**${category}**：${items.slice(0, 3).join('；')}${extra}`];
    });
    const inProgress = data.uncommittedChanges.slice(0, 4).map(change => {
        const status = FILE_STATUS[change.status];
        addSource({ kind: 'file', ref: change.path, label: `未提交${status}` });
        return `未提交${status}：${inlineText(change.path)}`;
    });
    if (data.uncommittedChanges.length > 4)
        inProgress.push(`另有 ${data.uncommittedChanges.length - 4} 个未提交文件。`);
    const conversation = sessions.filter(session => session.kind !== 'tool-failure' && session.role !== 'system');
    const shownSessions = new Set();
    for (const session of conversation) {
        if (!session.excerpt.trim() || shownSessions.has(session.sessionId))
            continue;
        shownSessions.add(session.sessionId);
        inProgress.push(`会话线索（待核对）：${inlineText(session.excerpt)}`);
        addSource(sessionSource(session));
        if (shownSessions.size === 2)
            break;
    }
    const openBlockers = [];
    const failures = new Set();
    for (const session of sessions) {
        if (session.kind !== 'tool-failure' || !session.excerpt.trim())
            continue;
        const key = session.excerpt.trim();
        if (failures.has(key))
            continue;
        failures.add(key);
        const failureTime = Date.parse(session.timestamp);
        const relatedChange = commits.find(commit => Date.parse(commit.date) > failureTime &&
            commit.filesChanged.some(file => mentionsFile(session.excerpt, file)));
        const older = Date.parse(data.collectedAt) - failureTime >= DAY_MS;
        openBlockers.push({
            summary: inlineText(session.excerpt),
            status: relatedChange || older ? 'possibly-stale' : 'needs-confirmation',
            evidence: relatedChange
                ? `失败后提交 ${inlineText(relatedChange.shortHash)} 修改了相关文件，需要复验。`
                : `${inlineText(session.timestamp)} 的会话记录，需要复验当前状态。`,
        });
        addSource(sessionSource(session));
        if (relatedChange)
            addSource(commitSource(relatedChange));
        if (failures.size === 3)
            break;
    }
    const nextSteps = [];
    for (const annotation of data.todos) {
        // Collector supplies path:line: text. Require the marker at the start of a comment.
        const match = /^(.*?:\d+):\s*(?:\/\/|\/\*+|\*|#|<!--|--|;)?\s*(TODO|FIXME)(?:\([^)]*\))?\s*[:：\s-]\s*(.+?)\s*(?:\*\/|-->)?$/u.exec(annotation);
        if (!match)
            continue;
        const [, location, marker, task] = match;
        const plan = `${inlineText(task)}（${inlineText(location)}）`;
        if (nextSteps.includes(plan))
            continue;
        nextSteps.push(plan);
        addSource({ kind: 'file', ref: location, label: `${marker} 注释` });
        if (marker === 'FIXME' && openBlockers.length < 3) {
            openBlockers.push({ summary: inlineText(task), status: 'active', evidence: `工作区仍有 FIXME 注释（${inlineText(location)}）。` });
        }
        if (nextSteps.length === 5)
            break;
    }
    if (nextSteps.length === 0) {
        if (openBlockers.length > 0) {
            nextSteps.push(`优先复验上述 ${openBlockers.length} 项待确认或未解决阻塞的当前状态（建议）。`);
        }
        if (data.uncommittedChanges.length > 0) {
            const sample = data.uncommittedChanges
                .slice(0, 2)
                .map(change => inlineText(change.path, 80))
                .join('、');
            nextSteps.push(`检查工作区 ${data.uncommittedChanges.length} 个未提交改动（如 ${sample}），继续完成或清理提交（建议）。`);
        }
    }
    const rawWarnings = data.isGitRepo
        ? data.warnings
        : data.warnings.filter(warning => !warning.startsWith('Git 仓库不可用：'));
    const warnings = rawWarnings.map(warning => inlineText(warning, 250));
    if (!data.isGitRepo)
        warnings.unshift('当前目录未检测到 Git 仓库，Git 提交与工作区变更不可用。');
    else if (commits.length === 0)
        warnings.push('所选时段内未采集到 Git 提交。');
    if (sessions.length === 0 && !warnings.some(w => w.includes('sessionQuery'))) {
        warnings.push('所选时段内未采集到本工作区的 DSH 会话。');
    }
    return {
        title: `${titleLabel} · ${dateTag(data.collectedAt)}`,
        generatedAt: data.collectedAt,
        workspace: data.workspace,
        sourceMode: 'live',
        ...(period ? { period } : {}),
        sections: { lastProgress, inProgress, openBlockers, nextSteps, sources: [...sources.values()] },
        warnings,
    };
}
