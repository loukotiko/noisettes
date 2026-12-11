import type { CardInstance, CardColor, GameEvent, GameState, PlayerColor } from '../../game/types.ts'

export type PublicGameView = Pick<GameState,
  'version' | 'rulesVersion' | 'cardCatalogVersion' | 'status' | 'activePlayerId' | 'turnNumber' | 'board' | 'river' | 'graveyard' | 'winnerId' | 'score' | 'events'
> & {
  players: Array<{ id: string; color: PlayerColor }>
  board: Array<CardInstance | null>
  river: CardInstance[]
  graveyard: CardInstance[]
  events: GameEvent[]
  poolCount: number
}

export type GameSeat = {
  seat: number
  playerId: string
  deckName: string | null
  color?: CardColor
}
