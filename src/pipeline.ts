/**
 * Assembly / Composition Layer (`collector -> generator -> presentation`).
 *
 * This module is the sole orchestrator connecting the three decoupled domain layers:
 * - `src/collector/`          (facts collection — knows nothing about generator or presentation)
 * - `src/generator/`          (domain synthesis — knows nothing about collector or presentation)
 * - `src/presentation/`       (Markdown rendering & DSH UI — knows nothing about collector or generator)
 */

import { collectStandupData } from './collector/index.ts'
import { createMockStandupDraft, generateStandupDraft } from './generator/index.ts'
import { renderStandupMarkdown } from './presentation/formatter.ts'
import type {
  ServiceLookup,
  StandupCollectedData,
  StandupCollector,
  StandupDemoScenario,
  StandupOptions,
  StandupRenderer,
  StandupResult,
  StandupService,
} from './types.ts'

export interface StandupPipelineDeps {
  /** Runtime service lookup (e.g. Cordis `Context`) passed to optional DSH ports (`sessionQuery`, `llm`). */
  services?: ServiceLookup
  /** Optional custom collector override for dependency injection / testing. */
  collect?: StandupCollector
  /** Optional custom renderer override for dependency injection / testing. */
  render?: StandupRenderer
}

/** Build a rendered `StandupResult` for one of the built-in deterministic mock scenarios. */
export function createMockStandupResult(
  scenario: StandupDemoScenario = 'normal',
  options: StandupOptions = {},
  render: StandupRenderer = renderStandupMarkdown,
): StandupResult {
  const draft = createMockStandupDraft(scenario, options)
  return { ...draft, markdown: render(draft) }
}

/** Synthesize and render a `StandupResult` directly from already-collected data. */
export async function generateStandupFromData(
  data: StandupCollectedData,
  options: StandupOptions = {},
  services?: ServiceLookup,
  render: StandupRenderer = renderStandupMarkdown,
): Promise<StandupResult> {
  const draft = await generateStandupDraft(data, options, services)
  return { ...draft, markdown: render(draft) }
}

/**
 * Assemble a `StandupService` pipeline from pluggable collector, generator, and renderer stages.
 */
export function createStandupPipeline(deps: StandupPipelineDeps = {}): StandupService {
  const collect: StandupCollector =
    deps.collect ?? ((options) => collectStandupData(deps.services, options))
  const render: StandupRenderer = deps.render ?? renderStandupMarkdown

  return {
    async generate(options: StandupOptions = {}): Promise<StandupResult> {
      options.signal?.throwIfAborted()
      if (options.demo !== undefined) {
        return createMockStandupResult(options.demo, options, render)
      }
      const collected = await collect(options)
      return generateStandupFromData(collected, options, deps.services, render)
    },
  }
}

/** Convenience entry executing the default `collector -> generator -> formatter` pipeline. */
export async function generateStandup(
  services: ServiceLookup | undefined,
  options: StandupOptions = {},
): Promise<StandupResult> {
  return createStandupPipeline({ services }).generate(options)
}
