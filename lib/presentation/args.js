/**
 * [Person E — Command Argument Parser for `/standup`]
 */
const VALID_DEMO_SCENARIOS = new Set(['normal', 'stale', 'empty', 'fallback']);
export const STANDUP_USAGE = [
    '用法：`/standup [选项]`',
    '',
    '选项：',
    '- `--days <N>` / `-d <N>`   回溯最近 N 天（1~30），默认回溯最近 3 天以恢复近期工作上下文',
    '  `--days 1` 生成开发日报，`--days 7` 生成开发周报。',
    '- `--copy` / `-c`          将生成的简报 Markdown 复制到剪贴板',
    '- `--save [路径]` / `-s`   将简报保存为 `.md` 文件（默认 `standup-YYYY-MM-DD.md`）',
    '- `--demo <场景>`          使用内置 Mock 场景预览（`normal` | `stale` | `empty` | `fallback`）',
    '- `--help` / `-h`          显示本帮助信息',
].join('\n');
/** Split a command input line into tokens, supporting single and double quotes. */
function tokenizeArgs(rawInput) {
    const tokens = [];
    let current = '';
    let quote = null;
    for (let i = 0; i < rawInput.length; i += 1) {
        const ch = rawInput[i];
        if (quote !== null) {
            if (ch === quote) {
                quote = null;
            }
            else {
                current += ch;
            }
            continue;
        }
        if (ch === '"' || ch === "'") {
            quote = ch;
            continue;
        }
        if (/\s/u.test(ch)) {
            if (current.length > 0) {
                tokens.push(current);
                current = '';
            }
            continue;
        }
        current += ch;
    }
    if (current.length > 0)
        tokens.push(current);
    return tokens;
}
export function parseStandupArgs(rawInput) {
    const tokens = tokenizeArgs(rawInput.trim());
    const parsed = {
        help: false,
        exportOptions: {},
    };
    for (let i = 0; i < tokens.length; i += 1) {
        const token = tokens[i];
        if (token === '--help' || token === '-h') {
            parsed.help = true;
            continue;
        }
        if (token === '--copy' || token === '-c') {
            parsed.exportOptions.copy = true;
            continue;
        }
        if (token === '--save' || token === '-s') {
            parsed.exportOptions.save = true;
            const next = tokens[i + 1];
            if (next !== undefined && !next.startsWith('-')) {
                parsed.exportOptions.savePath = next;
                i += 1;
            }
            continue;
        }
        if (token.startsWith('--save=')) {
            const value = token.slice('--save='.length).trim();
            parsed.exportOptions.save = true;
            if (value.length > 0)
                parsed.exportOptions.savePath = value;
            continue;
        }
        if (token === '--days' || token === '-d' || token.startsWith('--days=')) {
            const rawValue = token.startsWith('--days=')
                ? token.slice('--days='.length)
                : tokens[i + 1];
            if (!token.startsWith('--days='))
                i += 1;
            const n = Number(rawValue);
            if (!Number.isInteger(n) || n < 1 || n > 30) {
                return {
                    ok: false,
                    error: `无效的 --days 参数 "${rawValue ?? ''}"：请传入 1 到 30 之间的整数。\n\n${STANDUP_USAGE}`,
                };
            }
            parsed.days = n;
            continue;
        }
        if (token === '--demo' || token.startsWith('--demo=')) {
            const rawValue = token.startsWith('--demo=')
                ? token.slice('--demo='.length)
                : tokens[i + 1];
            if (!token.startsWith('--demo='))
                i += 1;
            if (!rawValue || !VALID_DEMO_SCENARIOS.has(rawValue)) {
                return {
                    ok: false,
                    error: `无效的 --demo 场景 "${rawValue ?? ''}"：可选值为 normal、stale、empty、fallback。\n\n${STANDUP_USAGE}`,
                };
            }
            parsed.demo = rawValue;
            continue;
        }
        return {
            ok: false,
            error: `无法识别的参数 "${token}"。\n\n${STANDUP_USAGE}`,
        };
    }
    return { ok: true, value: parsed };
}
