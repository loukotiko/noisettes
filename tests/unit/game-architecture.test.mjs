import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const srcDir = path.join(root, 'src')
const gameDir = path.join(srcDir, 'game')

async function sourceFilesUnder(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(entries.map(async (entry) => {
    const fullPath = path.join(directory, entry.name)
    return entry.isDirectory() ? sourceFilesUnder(fullPath) : /\.tsx?$/.test(entry.name) ? [fullPath] : []
  }))
  return nested.flat()
}

function parseModuleReferences(source) {
  const references = []
  const pattern = /\b(import|export)\s+(type\s+)?[\s\S]*?\sfrom\s+(['"])([^'"]+)\3/g
  for (const match of source.matchAll(pattern)) {
    references.push({ specifier: match[4], typeOnly: Boolean(match[2]) })
  }
  return references
}

function resolveLocalModule(fromFile, specifier) {
  if (!specifier.startsWith('.')) return null
  const base = path.resolve(path.dirname(fromFile), specifier)
  const candidates = [
    ...( /\.(?:tsx?|json)$/.test(base) ? [base] : []),
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.json`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ]
  return candidates.find((candidate) => existsSync(candidate)) ?? null
}

function featureName(file) {
  const relative = path.relative(path.join(srcDir, 'features'), file)
  if (relative.startsWith('..') || path.isAbsolute(relative)) return null
  return relative.split(path.sep)[0]
}

test('domain modules stay independent of framework, browser, network, and persistence', async () => {
  const files = await sourceFilesUnder(gameDir)
  assert.ok(files.length > 0)

  for (const file of files) {
    const references = parseModuleReferences(await readFile(file, 'utf8'))
    for (const { specifier } of references) {
      assert.ok(specifier.startsWith('.'), `${path.relative(root, file)} imports external module ${specifier}`)
      const target = resolveLocalModule(file, specifier)
      assert.ok(target && (target === gameDir || target.startsWith(`${gameDir}${path.sep}`)),
        `${path.relative(root, file)} imports outside src/game: ${specifier}`)
    }
  }
})

test('feature-to-feature dependencies use the other feature public entrypoint', async () => {
  const files = await sourceFilesUnder(srcDir)

  for (const file of files) {
    const sourceFeature = featureName(file)
    if (!sourceFeature) continue

    const references = parseModuleReferences(await readFile(file, 'utf8'))
    for (const { specifier } of references) {
      const target = resolveLocalModule(file, specifier)
      const targetFeature = target && featureName(target)
      if (!targetFeature || targetFeature === sourceFeature) continue

      assert.equal(path.basename(target), 'index.ts',
        `${path.relative(root, file)} reaches into ${targetFeature} internals through ${specifier}`)
    }
  }
})

test('static source module graph has no cycles', async () => {
  const files = await sourceFilesUnder(srcDir)
  const sourceSet = new Set(files)
  const graph = new Map()

  for (const file of files) {
    const references = parseModuleReferences(await readFile(file, 'utf8'))
    const targets = references
      .filter(({ typeOnly }) => !typeOnly)
      .map(({ specifier }) => resolveLocalModule(file, specifier))
      .filter((target) => target && sourceSet.has(target))
    graph.set(file, targets)
  }

  const active = new Set()
  const complete = new Set()
  function visit(file, trail) {
    if (active.has(file)) throw new Error(`Import cycle: ${[...trail, file].map((item) => path.relative(root, item)).join(' -> ')}`)
    if (complete.has(file)) return

    active.add(file)
    for (const target of graph.get(file) ?? []) visit(target, [...trail, file])
    active.delete(file)
    complete.add(file)
  }

  for (const file of graph.keys()) visit(file, [])
})

test('Supabase client construction and environment configuration have one owner', async () => {
  const files = await sourceFilesUnder(srcDir)
  const owners = []

  for (const file of files) {
    const source = await readFile(file, 'utf8')
    if (/createClient\s*\(|import\.meta\.env/.test(source)) owners.push(path.relative(srcDir, file))
  }

  assert.deepEqual(owners, [path.join('lib', 'supabase.ts')])
})

test('card data has stable unique IDs and typed effect-shaped records', async () => {
  const jsonFiles = (await readdir(path.join(gameDir, 'cards'))).filter((file) => file.endsWith('.json'))
  const cards = (await Promise.all(jsonFiles.map(async (file) => JSON.parse(await readFile(path.join(gameDir, 'cards', file), 'utf8'))))).flat()
  const ids = cards.map((card) => card.id)

  assert.ok(cards.length >= 10, 'catalogue needs enough distinct cards to build a deck')
  assert.ok(ids.every((id) => typeof id === 'string' && id.length > 0))
  assert.equal(new Set(ids).size, ids.length)
  assert.ok(cards.every((card) => Number.isInteger(card.basePower) && Array.isArray(card.effects)))
  assert.ok(cards.every((card) => card.effects.every((effect) => typeof effect.operation === 'string' && typeof effect.trigger === 'string')))
})

test('card-specific rule branches are not embedded in the interpreter', async () => {
  const engine = await readFile(path.join(gameDir, 'engine.ts'), 'utf8')
  const catalogIds = new Set()
  for (const file of await readdir(path.join(gameDir, 'cards'))) {
    if (!file.endsWith('.json')) continue
    const definitions = JSON.parse(await readFile(path.join(gameDir, 'cards', file), 'utf8'))
    for (const definition of definitions) catalogIds.add(definition.id)
  }

  for (const id of catalogIds) {
    assert.ok(!engine.includes(id), `engine.ts must not embed card ID ${id}`)
  }
})
