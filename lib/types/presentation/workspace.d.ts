/**
 * Resolve the target workspace directory from a DSH Agent instance.
 *
 * In `@deepseek-ai/dsh-agent` + `@deepseek-ai/dsh-session`, the authoritative
 * workspace path lives on `agent.session.header.cwd`. Fallback keys support
 * minimal test doubles and custom adapters before falling back to `process.cwd()`.
 */
export declare function resolveWorkspaceCwd(agent: unknown, overrideCwd?: string): string;
