import { supabase } from '../../lib/supabase'

export type SavedDeck = {
  id: string
  name: string
  cardIds: string[]
}

function parseSavedDeck(value: unknown): SavedDeck {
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
  return { id: row.id, name: row.name, cardIds }
}

export async function loadSavedDecks(): Promise<SavedDeck[]> {
  if (!supabase) throw new Error('Supabase n’est pas configuré.')

  const { data, error } = await supabase
    .from('decks')
    .select('id,name,deck_cards(card_id)')
    .order('created_at', { ascending: false })

  if (error) throw error
  if (!Array.isArray(data)) throw new Error('Réponse de decks invalide.')

  return data.map(parseSavedDeck)
}

export async function saveDeck(name: string, cardIds: string[]): Promise<string> {
  if (!supabase) throw new Error('Supabase n’est pas configuré.')

  const { data, error } = await supabase.rpc('save_deck', {
    p_name: name.trim(),
    p_card_ids: cardIds,
  })
  if (error) throw error
  if (typeof data !== 'string' || data.length === 0) {
    throw new Error('Réponse de sauvegarde invalide.')
  }

  return data
}