/**
 * Automated architectural boundary tests enforcing clean module decoupling:
 *
 * - `src/types.ts` has zero runtime imports.
 * - `src/collector/` never imports `generator/`, `presentation/`, or `@deepseek-ai/*`.
 * - `src/generator/` never imports `collector/`, `presentation/`, or `@deepseek-ai/*`.
 * - `src/presentation/` never imports `collector/` or `generator/`.
 * - `createStandupPipeline()` supports full dependency injection of collector & renderer.
 */

import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createStandupPipeline } from '../lib/index.js'

const srcRoot = fileURLToPath(new URL('../src', import.meta.url))

async function collectTsFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await collectTsFiles(full)))
    } else if (entry.name.endsWith('.ts')) {
      files.push(full)
    }
  }
  return files
}

function extractImportSpecifiers(source) {
  const specs = []
  const pattern = /^\s*(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/gmu
  for (const match of source.matchAll(pattern)) {
    specs.push(match[1])
  }
  return specs
}

test('module boundaries: collector, generator, and presentation have zero cross-layer imports', async () => {
  const rules = [
    {
      layer: 'collector',
      forbidden: [/\bgenerator\b/, /\bpresentation\b/, /pipeline/, /^@deepseek-ai\//],
    },
    {
      layer: 'generator',
      forbidden: [/\bcollector\b/, /\bpresentation\b/, /pipeline/, /^@deepseek-ai\//],
    },
    {
      layer: 'presentation',
      forbidden: [/\bcollector\b/, /\bgenerator\b/, /pipeline/],
    },
  ]

  for (const { layer, forbidden } of rules) {
    const files = await collectTsFiles(join(srcRoot, layer))
    assert.ok(files.length > 0, `expected files in src/${layer}`)
    for (const file of files) {
      const content = await readFile(file, 'utf8')
      const specs = extractImportSpecifiers(content)
      for (const spec of specs) {
        for (const pattern of forbidden) {
          assert.equal(
            pattern.test(spec),
            false,
            `Architectural violation in ${file}: forbidden import "${spec}"`,
          )
        }
      }
    }
  }

  const typesSource = await readFile(join(srcRoot, 'types.ts'), 'utf8')
  assert.deepEqual(extractImportSpecifiers(typesSource), [], 'src/types.ts must stay dependency-free')
})

test('assembly layer supports swapping collector and renderer via dependency injection', async () => {
  const customCollectorCalls = []
  const customRendererCalls = []

  const pipeline = createStandupPipeline({
    collect: async (options) => {
      customCollectorCalls.push(options)
      return {
        workspace: '/di-workspace',
        isGitRepo: true,
        commits: [],
        uncommittedChanges: [{ path: 'src/di.ts', status: 'modified' }],
        sessions: [],
        todos: ['src/di.ts:1: // TODO: verify DI boundary'],
        warnings: [],
        collectedAt: '2026-12-17T09:00:00.000Z',
      }
    },
    render: (draft) => {
      customRendererCalls.push(draft)
      return `CUSTOM:${draft.title}:${draft.sections.nextSteps.length}`
    },
  })

  const result = await pipeline.generate({ days: 1 })
  assert.equal(customCollectorCalls.length, 1)
  assert.equal(customRendererCalls.length, 1)
  assert.match(result.markdown, /^CUSTOM:开发日报 · 2026-12-17:1$/)
})
