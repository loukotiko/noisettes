import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const catalogueDirectory = resolve(root, 'src/game/cards')
const outputDirectory = resolve(root, 'public/cards')
const catalogueFiles = (await readdir(catalogueDirectory)).filter((file) => file.endsWith('.json')).sort()
const cards = (await Promise.all(catalogueFiles.map(async (file) =>
  JSON.parse(await readFile(resolve(catalogueDirectory, file), 'utf8')),
))).flat()
const palettes = [
  ['#243d3c', '#d2a75f'], ['#493044', '#c77a59'], ['#31435a', '#d69773'], ['#4b382d', '#a8bd83'],
  ['#5b3440', '#e3b45e'], ['#294e57', '#c38783'], ['#52472b', '#92aeb7'], ['#3b3e50', '#d5a56b'],
  ['#6b4432', '#a8bd83'], ['#394d38', '#d48c68'], ['#50364c', '#d7bc76'], ['#354a58', '#d38a74'],
  ['#5a3e2e', '#e4ba78'], ['#344d47', '#d18b66'], ['#594b36', '#dbbb73'], ['#73533b', '#e2c34f'],
  ['#423d60', '#d7a260'], ['#344856', '#b69ad4'], ['#4f352c', '#d4a36a'],
]

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
  })[character])
}

function cardSvg(card, index) {
  const [ink, accent] = palettes[index % palettes.length]
  const serial = String(index + 1).padStart(2, '0')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" role="img" aria-labelledby="title desc">
  <title id="title">${escapeXml(card.name)} — ${escapeXml(card.emoji)}</title>
  <desc id="desc">Carte carrée de ${escapeXml(card.name)} illustrée par l’emoji ${escapeXml(card.emoji)}</desc>
  <rect width="320" height="320" rx="12" fill="#e9dec4"/>
  <rect x="12" y="12" width="296" height="296" rx="8" fill="${accent}"/>
  <rect x="24" y="24" width="272" height="272" rx="5" fill="#f3e8cd" stroke="${ink}" stroke-width="4"/>
  <path d="M38 81h244M38 244h244" stroke="${ink}" stroke-width="2" opacity=".55"/>
  <circle cx="160" cy="163" r="91" fill="${accent}" opacity=".22"/>
  <circle cx="160" cy="163" r="78" fill="none" stroke="${ink}" stroke-width="2" stroke-dasharray="3 8" opacity=".6"/>
  <text x="160" y="181" text-anchor="middle" dominant-baseline="central" font-family="Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif" font-size="112">${escapeXml(card.emoji)}</text>
  <circle cx="55" cy="55" r="23" fill="${ink}"/>
  <text x="55" y="62" text-anchor="middle" fill="#fff8e9" font-family="Georgia,serif" font-size="19" font-weight="700">${card.basePower}</text>
  <text x="282" y="59" text-anchor="end" fill="${ink}" font-family="monospace" font-size="10" letter-spacing="1">${serial} / ${cards.length}</text>
  <text x="160" y="276" text-anchor="middle" fill="${ink}" font-family="Georgia,serif" font-size="14" font-weight="700">${escapeXml(card.name)}</text>
</svg>`
}

await mkdir(outputDirectory, { recursive: true })
for (const [index, card] of cards.entries()) {
  if (!card.emoji) throw new Error(`Missing emoji for ${card.id}`)
  await writeFile(resolve(outputDirectory, `${card.id}.svg`), cardSvg(card, index), 'utf8')
}
console.log(`Generated ${cards.length} square SVG emoji cards in public/cards.`)
