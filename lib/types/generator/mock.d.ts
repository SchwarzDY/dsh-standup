/**
 * Deterministic mock standup briefs for Person E's parallel UI/command development
 * and course demo scenarios.
 *
 * Scenarios:
 * - `normal`:   Typical next-day resume with commits, uncommitted file, and clear next steps.
 * - `stale`:    Demonstrates freshness labeling (distinguishing active vs possibly-stale blockers).
 * - `empty`:    Non-git directory or no recent commits/sessions.
 * - `fallback`: LLM summarization unavailable, degraded to local git/file facts.
 */
import type { StandupDemoScenario, StandupOptions, StandupResult } from '../types.ts';
export declare function createMockStandupResult(scenario?: StandupDemoScenario, options?: StandupOptions): StandupResult;
