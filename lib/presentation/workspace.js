/**
 * Resolve the target workspace directory from a DSH Agent instance.
 *
 * In `@deepseek-ai/dsh-agent` + `@deepseek-ai/dsh-session`, the authoritative
 * workspace path lives on `agent.session.header.cwd`. Fallback keys support
 * minimal test doubles and custom adapters before falling back to `process.cwd()`.
 */
export function resolveWorkspaceCwd(agent, overrideCwd) {
    if (overrideCwd && overrideCwd.trim().length > 0)
        return overrideCwd;
    if (agent && typeof agent === 'object') {
        const record = agent;
        const session = record.session;
        if (session && typeof session === 'object') {
            const header = session.header;
            if (header && typeof header === 'object') {
                const sessionCwd = header.cwd;
                if (typeof sessionCwd === 'string' && sessionCwd.trim().length > 0) {
                    return sessionCwd;
                }
            }
        }
        for (const key of ['cwd', 'workspace', 'workspacePath', 'rootDir']) {
            if (typeof record[key] === 'string' && record[key].trim().length > 0) {
                return record[key];
            }
        }
    }
    return process.cwd();
}
