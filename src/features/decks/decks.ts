import { supabase } from '../../lib/supabase'
import { parseSavedDeck, type SavedDeck } from './deck-validation'
export type { SavedDeck } from './deck-validation'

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
