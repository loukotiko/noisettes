export type SavedDeck = {
  id: string
  name: string
  cardIds: string[]
}

/** Validate persisted data at the boundary before it enters the UI. */
export function parseSavedDeck(value: unknown): SavedDeck {
  if (typeof value !== 'object' || value === null) {
    throw new Error('Données de deck invalides.')
  }

  const row = value as Record<string, unknown>
  if (typeof row.id !== 'string' || typeof row.name !== 'string' || !Array.isArray(row.deck_cards)) {
    throw new Error('Données de deck invalides.')
  }

  const cardIds = row.deck_cards.map((entry) => {
    if (typeof entry !== 'object' || entry === null || typeof (entry as Record<string, unknown>).card_id !== 'string') {
      throw new Error('Données de cartes de deck invalides.')
    }
    return (entry as Record<string, string>).card_id
  })

  if (cardIds.length !== 10) throw new Error('Le deck doit contenir 10 cartes.')
  if (new Set(cardIds).size !== cardIds.length) throw new Error('Le deck doit contenir 10 cartes distinctes.')

  return { id: row.id, name: row.name, cardIds }
}
