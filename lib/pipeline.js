/**
 * Assembly / Composition Layer (`collector -> generator -> presentation`).
 *
 * This module is the sole orchestrator connecting the three decoupled domain layers:
 * - `src/collector/`          (facts collection — knows nothing about generator or presentation)
 * - `src/generator/`          (domain synthesis — knows nothing about collector or presentation)
 * - `src/presentation/`       (Markdown rendering & DSH UI — knows nothing about collector or generator)
 */
import { collectStandupData } from "./collector/index.js";
import { createMockStandupDraft, generateStandupDraft } from "./generator/index.js";
import { renderStandupMarkdown } from "./presentation/formatter.js";
/** Build a rendered `StandupResult` for one of the built-in deterministic mock scenarios. */
export function createMockStandupResult(scenario = 'normal', options = {}, render = renderStandupMarkdown) {
    const draft = createMockStandupDraft(scenario, options);
    return { ...draft, markdown: render(draft) };
}
/** Synthesize and render a `StandupResult` directly from already-collected data. */
export async function generateStandupFromData(data, options = {}, services, render = renderStandupMarkdown) {
    const draft = await generateStandupDraft(data, options, services);
    return { ...draft, markdown: render(draft) };
}
/**
 * Assemble a `StandupService` pipeline from pluggable collector, generator, and renderer stages.
 */
export function createStandupPipeline(deps = {}) {
    const collect = deps.collect ?? ((options) => collectStandupData(deps.services, options));
    const render = deps.render ?? renderStandupMarkdown;
    return {
        async generate(options = {}) {
            options.signal?.throwIfAborted();
            if (options.demo !== undefined) {
                return createMockStandupResult(options.demo, options, render);
            }
            const collected = await collect(options);
            return generateStandupFromData(collected, options, deps.services, render);
        },
    };
}
/** Convenience entry executing the default `collector -> generator -> formatter` pipeline. */
export async function generateStandup(services, options = {}) {
    return createStandupPipeline({ services }).generate(options);
}
