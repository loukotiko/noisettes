import { supabase } from '../../lib/supabase'

export type CreatedMatch = {
  id: string
  code: string
}

export type MatchRoom = {
  id: string
  code: string
  status: string
  seats: Array<{ seat: number; playerId: string; deckName: string | null }>
}

function parseMatchRoom(value: unknown): MatchRoom {
  if (typeof value !== 'object' || value === null) {
    throw new Error('Données de salle invalides.')
  }

  const row = value as Record<string, unknown>
  if (typeof row.id !== 'string' || typeof row.code !== 'string' || typeof row.status !== 'string' || !Array.isArray(row.match_players)) {
    throw new Error('Données de salle invalides.')
  }

  const seats = row.match_players.map((value) => {
    if (typeof value !== 'object' || value === null) {
      throw new Error('Données de siège invalides.')
    }

    const player = value as Record<string, unknown>
    if (typeof player.seat !== 'number' || typeof player.player_id !== 'string' || (typeof player.deck_name !== 'string' && player.deck_name !== null)) {
      throw new Error('Données de siège invalides.')
    }

    return { seat: player.seat, playerId: player.player_id, deckName: player.deck_name }
  })

  return { id: row.id, code: row.code, status: row.status, seats: seats.sort((left, right) => left.seat - right.seat) }
}

export async function loadMatchRoom(matchId: string): Promise<MatchRoom> {
  if (!supabase) throw new Error('Supabase n’est pas configuré.')

  const { data, error } = await supabase
    .from('matches')
    .select('id,code,status,match_players(seat,player_id,deck_name)')
    .eq('id', matchId)
    .single()

  if (error) throw error
  return parseMatchRoom(data)
}

export async function createMatch(deckId: string): Promise<CreatedMatch> {
  if (!supabase) throw new Error('Supabase n’est pas configuré.')

  const { data, error } = await supabase.rpc('create_match', { p_deck_id: deckId })
  if (error) throw error
  if (typeof data !== 'object' || data === null) {
    throw new Error('Réponse de création invalide.')
  }

  const match = data as Record<string, unknown>
  if (typeof match.match_id !== 'string' || typeof match.code !== 'string') {
    throw new Error('Réponse de création invalide.')
  }

  return { id: match.match_id, code: match.code }
}

export async function prepareMatchJoin(code: string): Promise<string> {
  if (!supabase) throw new Error('Supabase n’est pas configuré.')

  const { data, error } = await supabase.rpc('prepare_match_join', { p_code: code })
  if (error) throw error
  if (typeof data !== 'string' || data.length === 0) {
    throw new Error('Réponse de jonction invalide.')
  }

  return data
}

export async function confirmMatchJoin(matchId: string, deckId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase n’est pas configuré.')

  const { error } = await supabase.rpc('confirm_match_join', {
    p_match_id: matchId,
    p_deck_id: deckId,
  })
  if (error) throw error
}
