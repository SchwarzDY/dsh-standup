/**
 * Assembly / Composition Layer (`collector -> generator -> presentation`).
 *
 * This module is the sole orchestrator connecting the three decoupled domain layers:
 * - `src/collector/`          (facts collection — knows nothing about generator or presentation)
 * - `src/generator/`          (domain synthesis — knows nothing about collector or presentation)
 * - `src/presentation/`       (Markdown rendering & DSH UI — knows nothing about collector or generator)
 */
import type { ServiceLookup, StandupCollectedData, StandupCollector, StandupDemoScenario, StandupOptions, StandupRenderer, StandupResult, StandupService } from './types.ts';
export interface StandupPipelineDeps {
    /** Runtime service lookup (e.g. Cordis `Context`) passed to optional DSH ports (`sessionQuery`, `llm`). */
    services?: ServiceLookup;
    /** Optional custom collector override for dependency injection / testing. */
    collect?: StandupCollector;
    /** Optional custom renderer override for dependency injection / testing. */
    render?: StandupRenderer;
}
/** Build a rendered `StandupResult` for one of the built-in deterministic mock scenarios. */
export declare function createMockStandupResult(scenario?: StandupDemoScenario, options?: StandupOptions, render?: StandupRenderer): StandupResult;
/** Synthesize and render a `StandupResult` directly from already-collected data. */
export declare function generateStandupFromData(data: StandupCollectedData, options?: StandupOptions, services?: ServiceLookup, render?: StandupRenderer): Promise<StandupResult>;
/**
 * Assemble a `StandupService` pipeline from pluggable collector, generator, and renderer stages.
 */
export declare function createStandupPipeline(deps?: StandupPipelineDeps): StandupService;
/** Convenience entry executing the default `collector -> generator -> formatter` pipeline. */
export declare function generateStandup(services: ServiceLookup | undefined, options?: StandupOptions): Promise<StandupResult>;
