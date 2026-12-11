export type PlayerColor = 'blue' | 'red'
export type CardColor = PlayerColor | 'neutral'
export type CardZone = 'pool' | 'river' | 'board' | 'graveyard'
export type EffectTrigger = 'played' | 'turn_start' | 'turn_end' | 'destroying' | 'destroyed' | 'created' | 'continuous' | 'color_change_attempt' | 'power_modified'
export type EffectOperation =
  | 'modify_power'
  | 'change_color'
  | 'change_color_random'
  | 'change_color_and_power'
  | 'swap_colors'
  | 'destroy'
  | 'destroy_and_move_self'
  | 'destroy_if_power_at_least'
  | 'destroy_and_absorb'
  | 'transfer_power_to_destroyer'
  | 'move_self_to_random_empty'
  | 'create_card'
  | 'transform'
  | 'draw_to_river'
  | 'move_to_graveyard'
  | 'return_to_pool'
  | 'resurrect'

export type EffectTarget =
  | 'self'
  | 'adjacent_allies'
  | 'adjacent_enemies'
  | 'adjacent_board'
  | 'random_adjacent'
  | 'all_allies'
  | 'all_enemies'
  | 'all_board'
  | 'random_ally'
  | 'random_enemy'
  | 'random_board'
  | 'random_river'
  | 'random_graveyard'
  | 'adjacent_weakest'
  | 'destroyer'
  | 'all_animals'

export type EffectColor = 'owner' | 'opponent' | 'neutral'
export type EffectDestination = 'board' | 'river'
export type EffectScope = 'owner_turn' | 'each_turn'

export type CardEffect = {
  trigger: EffectTrigger
  operation: EffectOperation
  scope?: EffectScope
  target?: EffectTarget
  amount?: number
  color?: EffectColor
  cardId?: string
  destination?: EffectDestination
  /** Multiplies a continuous bonus by the number of selected cards. */
  perTarget?: boolean
  category?: string
}

export type CardDefinition = {
  id: string
  name: string
  emoji: string
  category: string
  description: string
  basePower: number
  effects: CardEffect[]
}

export type Player = {
  id: string
  color: PlayerColor
  deckCardIds: string[]
}

export type CardInstance = {
  instanceId: string
  definitionId: string
  zone: CardZone
  color: CardColor
  basePower: number
  permanentPowerDelta: number
  currentPower: number
}

export type GameEvent = {
  type: 'turn_started' | 'card_played' | 'effect_resolved' | 'card_created' | 'card_resurrected' | 'card_destroyed' | 'card_drawn' | 'turn_ended' | 'game_finished'
  message: string
  cardInstanceId?: string
  position?: number
}

export type GameState = {
  version: 1
  rulesVersion: number
  cardCatalogVersion: number
  status: 'playing' | 'finished'
  players: [Player, Player]
  activePlayerId: string
  turnNumber: number
  board: Array<CardInstance | null>
  pool: CardInstance[]
  river: CardInstance[]
  graveyard: CardInstance[]
  nextInstanceNumber: number
  events: GameEvent[]
  winnerId: string | null
  score: Record<string, number>
}

export type RandomSource = () => number

export type CreateGameInput = {
  players: [{ id: string; deckCardIds: string[] }, { id: string; deckCardIds: string[] }]
  random?: RandomSource
}

export type PlayCardInput = {
  playerId: string
  instanceId: string
  position: number
}
