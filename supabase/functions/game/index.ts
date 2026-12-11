import { createClient } from '@supabase/supabase-js'
import { createGame, playCard, scoreGame } from '../../../src/game/engine.ts'
import type { GameState } from '../../../src/game/types.ts'

const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Origin': '*',
  'Content-Type': 'application/json',
}

class RequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders })
}

function readKey(variable: string, legacyVariable: string): string {
  const keyMap = Deno.env.get(variable)
  if (keyMap) {
    const parsed = JSON.parse(keyMap) as Record<string, unknown>
    if (typeof parsed.default === 'string') return parsed.default
  }
  const legacy = Deno.env.get(legacyVariable)
  if (legacy) return legacy
  throw new RequestError('Configuration du serveur incomplète.', 500)
}

function secureRandom(): number {
  const value = new Uint32Array(1)
  crypto.getRandomValues(value)
  return value[0] / 0x1_0000_0000
}

function projectGame(state: GameState) {
  return {
    version: state.version,
    rulesVersion: state.rulesVersion,
    cardCatalogVersion: state.cardCatalogVersion,
    status: state.status,
    players: state.players.map(({ id, color }) => ({ id, color })),
    activePlayerId: state.activePlayerId,
    turnNumber: state.turnNumber,
    board: state.board,
    river: state.river,
    graveyard: state.graveyard,
    poolCount: state.pool.length,
    events: state.events.slice(-24),
    winnerId: state.winnerId,
    score: scoreGame(state),
  }
}

function trimEvents(state: GameState): GameState {
  return { ...state, events: state.events.slice(-100) }
}

async function handleRequest(request: Request) {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') throw new RequestError('Méthode non autorisée.', 405)

  const authorization = request.headers.get('Authorization')
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!accessToken) throw new RequestError('Connexion requise.', 401)

  const url = Deno.env.get('SUPABASE_URL')
  if (!url) throw new RequestError('Configuration du serveur incomplète.', 500)
  const publishableKey = readKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY')
  const secretKey = readKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')
  const authClient = createClient(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  })
  const admin = createClient(url, secretKey, { auth: { autoRefreshToken: false, persistSession: false } })

  const { data: authData, error: authError } = await authClient.auth.getUser(accessToken)
  if (authError || !authData.user || authData.user.is_anonymous) throw new RequestError('Connexion requise.', 401)

  let body: Record<string, unknown>
  try {
    const value: unknown = await request.json()
    if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error()
    body = value as Record<string, unknown>
  } catch {
    throw new RequestError('Requête invalide.', 400)
  }

  if (typeof body.matchId !== 'string' || !['state', 'play'].includes(String(body.action))) {
    throw new RequestError('Requête invalide.', 400)
  }

  const { data: match, error: matchError } = await admin
    .from('matches')
    .select('id,status,current_turn,match_players(seat,player_id,deck_id)')
    .eq('id', body.matchId)
    .maybeSingle()

  if (matchError) throw new RequestError('Impossible de charger la partie.', 500)
  if (!match || !['in_progress', 'finished'].includes(match.status)) throw new RequestError('La partie n’est pas prête.', 409)
  const seats = Array.isArray(match.match_players) ? match.match_players : []
  if (!seats.some((seat) => seat.player_id === authData.user.id)) throw new RequestError('Tu ne participes pas à cette partie.', 403)
  if (seats.length !== 2) throw new RequestError('Il faut deux joueurs pour commencer.', 409)

  const { data: storedState, error: stateError } = await admin.rpc('read_match_game_state', { p_match_id: match.id })
  if (stateError) throw new RequestError('Impossible de lire l’état de la partie.', 500)

  if (body.action === 'state') {
    let state: GameState
    if (storedState) {
      state = storedState as GameState
    } else {
      if (match.status !== 'in_progress') throw new RequestError('La partie est déjà terminée.', 409)
      const roster = [...seats].sort((left, right) => left.seat - right.seat)
      const decks = await Promise.all(roster.map(async (seat) => {
        if (typeof seat.deck_id !== 'string') throw new RequestError('Un deck de joueur est manquant.', 409)
        const { data, error } = await admin
          .from('deck_cards')
          .select('card_id,position')
          .eq('deck_id', seat.deck_id)
          .order('position', { ascending: true })
        if (error || !data || data.length !== 10) throw new RequestError('Un deck de joueur est invalide.', 409)
        return data.map((card) => card.card_id)
      }))

      state = trimEvents(createGame({
        players: [
          { id: String(roster[0].player_id), deckCardIds: decks[0] },
          { id: String(roster[1].player_id), deckCardIds: decks[1] },
        ],
        random: secureRandom,
      }))
      const { error: commitError } = await admin.rpc('commit_match_game_state', {
        p_match_id: match.id,
        p_expected_state: null,
        p_next_state: state,
        p_player_id: null,
        p_move_payload: null,
      })

      if (commitError) {
        const { data: racedState, error: raceError } = await admin.rpc('read_match_game_state', { p_match_id: match.id })
        if (raceError || !racedState) throw new RequestError('Impossible de lancer la partie.', 409)
        state = racedState as GameState
      }
    }
    return jsonResponse({ game: projectGame(state) })
  }

  if (!storedState) throw new RequestError('La partie n’a pas encore commencé.', 409)
  if (typeof body.instanceId !== 'string' || typeof body.position !== 'number' || !Number.isInteger(body.position)) throw new RequestError('Coup invalide.', 400)
  const state = storedState as GameState
  if (state.activePlayerId !== authData.user.id || match.current_turn !== authData.user.id) {
    throw new RequestError('Ce n’est pas ton tour.', 403)
  }

  let nextState: GameState
  try {
    nextState = trimEvents(playCard(state, {
      playerId: authData.user.id,
      instanceId: body.instanceId,
      position: Number(body.position),
    }, secureRandom))
  } catch (error) {
    throw new RequestError(error instanceof Error ? error.message : 'Coup invalide.', 400)
  }

  const move = { instanceId: body.instanceId, position: body.position }
  const { error: commitError } = await admin.rpc('commit_match_game_state', {
    p_match_id: match.id,
    p_expected_state: state,
    p_next_state: nextState,
    p_player_id: authData.user.id,
    p_move_payload: move,
  })
  if (commitError) throw new RequestError('Le jeu vient de changer. Actualise la partie et réessaie.', 409)

  return jsonResponse({ game: projectGame(nextState) })
}

Deno.serve(async (request) => {
  try {
    return await handleRequest(request)
  } catch (error) {
    const status = error instanceof RequestError ? error.status : 500
    const message = error instanceof RequestError ? error.message : 'Une erreur est survenue pendant la partie.'
    if (status === 500) console.error(error)
    return jsonResponse({ error: message }, status)
  }
})
