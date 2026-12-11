import { CARD_CATALOG, CARD_CATALOG_VERSION, getCardDefinition } from './cards.ts'
import type {
  CardColor,
  CardDefinition,
  CardEffect,
  CardInstance,
  CreateGameInput,
  EffectColor,
  EffectTarget,
  EffectTrigger,
  GameEvent,
  GameState,
  PlayCardInput,
  Player,
  PlayerColor,
  RandomSource,
} from './types.ts'

export const BOARD_SIZE = 5
export const BOARD_CELLS = BOARD_SIZE * BOARD_SIZE
export const DECK_SIZE = 10
export const INITIAL_RIVER_SIZE = 5
export const GAME_RULES_VERSION = 2
const MAX_EFFECT_RESOLUTIONS_PER_MOVE = 100

type ResolutionContext = {
  sourceId: string
  sourceColor: CardColor
  sourcePosition: number | null
  resolutions: number
  destroyerId?: string
  powerAmount?: number
}

export class GameRuleError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GameRuleError'
  }
}

function rollIndex(length: number, random: RandomSource): number {
  if (length <= 0) throw new GameRuleError('Cannot choose from an empty collection.')
  const value = random()
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new GameRuleError('Random source must return a value in [0, 1).')
  }
  return Math.floor(value * length)
}

function shuffle<T>(values: T[], random: RandomSource): T[] {
  for (let index = values.length - 1; index > 0; index -= 1) {
    const swapIndex = rollIndex(index + 1, random)
    ;[values[index], values[swapIndex]] = [values[swapIndex], values[index]]
  }
  return values
}

function makeInstance(definition: CardDefinition, instanceNumber: number, zone: CardInstance['zone']): CardInstance {
  return {
    instanceId: `card-${instanceNumber}`,
    definitionId: definition.id,
    zone,
    color: 'neutral',
    basePower: definition.basePower,
    permanentPowerDelta: 0,
    currentPower: definition.basePower,
  }
}

function getPlayer(state: GameState, playerId: string): Player {
  const player = state.players.find((entry) => entry.id === playerId)
  if (!player) throw new GameRuleError('Player does not belong to this game.')
  return player
}

function otherColor(color: CardColor): PlayerColor | 'neutral' {
  if (color === 'blue') return 'red'
  if (color === 'red') return 'blue'
  return 'neutral'
}

function relationColor(source: CardColor, requested: EffectColor | undefined): CardColor {
  if (requested === 'neutral') return 'neutral'
  if (requested === 'opponent') return otherColor(source)
  return source
}

function getCard(state: GameState, instanceId: string): CardInstance | undefined {
  return state.board.find((card) => card?.instanceId === instanceId)
    ?? state.river.find((card) => card.instanceId === instanceId)
    ?? state.pool.find((card) => card.instanceId === instanceId)
    ?? state.graveyard.find((card) => card.instanceId === instanceId)
}

function boardPosition(state: GameState, instanceId: string): number | null {
  const index = state.board.findIndex((card) => card?.instanceId === instanceId)
  return index < 0 ? null : index
}

function adjacentPositions(position: number): number[] {
  const row = Math.floor(position / BOARD_SIZE)
  const column = position % BOARD_SIZE
  const positions: number[] = []
  if (row > 0) positions.push(position - BOARD_SIZE)
  if (row < BOARD_SIZE - 1) positions.push(position + BOARD_SIZE)
  if (column > 0) positions.push(position - 1)
  if (column < BOARD_SIZE - 1) positions.push(position + 1)
  return positions
}

function boardCards(state: GameState): Array<{ card: CardInstance; position: number }> {
  return state.board.flatMap((card, position) => card ? [{ card, position }] : [])
}

function chooseRandom<T>(values: T[], random: RandomSource): T[] {
  if (values.length === 0) return []
  return [values[rollIndex(values.length, random)]]
}

function selectTargets(
  state: GameState,
  context: ResolutionContext,
  target: EffectTarget | undefined,
  random: RandomSource,
): CardInstance[] {
  const source = getCard(state, context.sourceId)
  const sourceColor = context.sourceColor
  const cardsOnBoard = boardCards(state)
  const adjacent = context.sourcePosition === null
    ? []
    : adjacentPositions(context.sourcePosition)
      .flatMap((position) => state.board[position] ? [{ card: state.board[position]!, position }] : [])
  const allies = cardsOnBoard.filter(({ card }) => card.color === sourceColor)
  const enemies = cardsOnBoard.filter(({ card }) => card.color !== sourceColor)
  const sourceEntry = cardsOnBoard.find(({ card }) => card.instanceId === context.sourceId)

  switch (target ?? 'self') {
    case 'self': return source && source.zone === 'board' ? [source] : []
    case 'adjacent_allies': return adjacent.filter(({ card }) => card.color === sourceColor).map(({ card }) => card)
    case 'adjacent_enemies': return adjacent.filter(({ card }) => card.color !== sourceColor).map(({ card }) => card)
    case 'adjacent_board': return adjacent.map(({ card }) => card)
    case 'random_adjacent': return chooseRandom(adjacent.map(({ card }) => card), random)
    case 'all_allies': return allies.map(({ card }) => card)
    case 'all_enemies': return enemies.map(({ card }) => card)
    case 'all_board': return cardsOnBoard.map(({ card }) => card)
    case 'random_ally': return chooseRandom(allies.map(({ card }) => card), random)
    case 'random_enemy': return chooseRandom(enemies.map(({ card }) => card), random)
    case 'random_board': return chooseRandom(cardsOnBoard.map(({ card }) => card), random)
    case 'random_river': return chooseRandom(state.river, random)
    case 'random_graveyard': return chooseRandom(state.graveyard, random)
    case 'destroyer': return context.destroyerId ? [getCard(state, context.destroyerId)].filter((card): card is CardInstance => Boolean(card && card.zone === 'board')) : []
    case 'all_animals': return cardsOnBoard.filter(({ card }) => getCardDefinition(card.definitionId).category === 'Animaux').map(({ card }) => card)
    case 'adjacent_weakest': {
      const weakest = adjacent.map(({ card }) => card).sort((a, b) => a.currentPower - b.currentPower)[0]
      return weakest ? [weakest] : []
    }
    default: return sourceEntry ? [sourceEntry.card] : []
  }
}

function pushEvent(state: GameState, event: GameEvent) {
  state.events.push(event)
}

function resetPower(card: CardInstance) {
  card.permanentPowerDelta = 0
  card.currentPower = card.basePower
}

function recalculateContinuousEffects(state: GameState) {
  const cards = boardCards(state)
  for (const { card } of cards) card.currentPower = card.basePower + card.permanentPowerDelta

  for (const { card: source, position } of cards) {
    const definition = getCardDefinition(source.definitionId)
    const context: ResolutionContext = { sourceId: source.instanceId, sourceColor: source.color, sourcePosition: position, resolutions: 0 }
    for (const effect of definition.effects) {
      if (effect.trigger !== 'continuous' || effect.operation !== 'modify_power' || !effect.amount) continue
      const targets = selectTargets(state, context, effect.target, () => 0)
      if (effect.perTarget) {
        const source = getCard(state, context.sourceId)
        if (source) source.currentPower += effect.amount * targets.length
      } else {
        for (const target of targets) target.currentPower += effect.amount
      }
    }
  }
}

function findZone(state: GameState, instanceId: string): { zone: 'river' | 'pool' | 'graveyard'; index: number } | null {
  for (const zone of ['river', 'pool', 'graveyard'] as const) {
    const index = state[zone].findIndex((card) => card.instanceId === instanceId)
    if (index >= 0) return { zone, index }
  }
  return null
}

function takeFromZone(state: GameState, instanceId: string): CardInstance | null {
  const found = findZone(state, instanceId)
  if (!found) return null
  return state[found.zone].splice(found.index, 1)[0]
}

function enforceResolutionLimit(context: ResolutionContext) {
  context.resolutions += 1
  if (context.resolutions > MAX_EFFECT_RESOLUTIONS_PER_MOVE) {
    throw new GameRuleError('Effect chain exceeded the per-move resolution limit.')
  }
}

function resolveTrigger(
  state: GameState,
  sourceId: string,
  trigger: EffectTrigger,
  random: RandomSource,
  context: ResolutionContext,
  previousColor?: CardColor,
  previousPosition?: number | null,
  destroyerId?: string,
  powerAmount?: number,
) {
  const source = getCard(state, sourceId)
  if (!source) return
  const sourceColor = previousColor ?? source.color
  const sourcePosition = previousPosition === undefined ? boardPosition(state, sourceId) : previousPosition
  const definition = getCardDefinition(source.definitionId)

  for (const effect of definition.effects) {
    if (effect.trigger !== trigger) continue
    if ((trigger === 'turn_start' || trigger === 'turn_end')
      && (effect.scope ?? 'owner_turn') === 'owner_turn'
      && sourceColor !== getPlayer(state, state.activePlayerId).color) continue
    enforceResolutionLimit(context)
    const effectContext = { sourceId, sourceColor, sourcePosition, resolutions: context.resolutions, destroyerId, powerAmount }
    resolveEffect(state, effect, effectContext, random, context)
    recalculateContinuousEffects(state)
    pushEvent(state, { type: 'effect_resolved', cardInstanceId: sourceId, message: `${definition.name}: ${effect.operation}` })
  }
}

function applyPowerDelta(state: GameState, target: CardInstance, amount: number, random: RandomSource, chain: ResolutionContext) {
  if (target.zone !== 'board' || amount === 0) return
  if (amount > 0) {
    for (const { card: observer } of boardCards(state)) {
      if (!getCardDefinition(observer.definitionId).effects.some((effect) => effect.trigger === 'power_modified')) continue
      resolveTrigger(state, observer.instanceId, 'power_modified', random, chain, target.color, boardPosition(state, target.instanceId), undefined, amount)
    }
  }
  target.permanentPowerDelta += amount
  target.currentPower += amount
}

function destroyCard(state: GameState, target: CardInstance, random: RandomSource, context: ResolutionContext, destroyerId = context.sourceId) {
  const position = boardPosition(state, target.instanceId)
  if (position === null) return
  resolveTrigger(state, target.instanceId, 'destroying', random, context)
  if (target.zone !== 'board' || boardPosition(state, target.instanceId) !== position) return
  const previousColor = target.color
  state.board[position] = null
  target.zone = 'graveyard'
  state.graveyard.push(target)
  pushEvent(state, { type: 'card_destroyed', cardInstanceId: target.instanceId, position, message: `${getCardDefinition(target.definitionId).name} détruite` })
  resolveTrigger(state, target.instanceId, 'destroyed', random, context, previousColor, position, destroyerId)
}

function addCreatedCard(
  state: GameState,
  definitionId: string,
  destination: 'board' | 'river',
  color: CardColor,
  position: number | null,
  random: RandomSource,
  context: ResolutionContext,
  power?: number,
) {
  const definition = getCardDefinition(definitionId)
  const card = makeInstance(definition, state.nextInstanceNumber++, destination)
  if (power !== undefined) {
    card.basePower = power
    card.currentPower = power
  }
  card.color = destination === 'river' ? 'neutral' : color

  if (destination === 'river') {
    state.river.push(card)
  } else {
    const emptyPositions = position === null
      ? state.board.flatMap((entry, index) => entry === null ? [index] : [])
      : state.board[position] === null ? [position] : []
    if (emptyPositions.length === 0) return
    const boardIndex = emptyPositions[rollIndex(emptyPositions.length, random)]
    state.board[boardIndex] = card
    pushEvent(state, { type: 'card_created', cardInstanceId: card.instanceId, position: boardIndex, message: `${definition.name} créée` })
    resolveTrigger(state, card.instanceId, 'created', random, context)
  }
  if (destination === 'river') {
    pushEvent(state, { type: 'card_created', cardInstanceId: card.instanceId, message: `${definition.name} ajoutée à la rivière` })
  }
}

function resolveEffect(
  state: GameState,
  effect: CardEffect,
  context: ResolutionContext,
  random: RandomSource,
  chain: ResolutionContext,
) {
  const targets = selectTargets(state, context, effect.target, random)

  switch (effect.operation) {
    case 'modify_power':
      for (const target of targets) applyPowerDelta(state, target, effect.amount ?? 0, random, chain)
      return

    case 'change_color':
      for (const target of targets) {
        if (target.zone !== 'board') continue
        if (getCardDefinition(target.definitionId).effects.some((candidate) => candidate.trigger === 'color_change_attempt')) {
          resolveTrigger(state, target.instanceId, 'color_change_attempt', random, chain)
          continue
        }
        target.color = relationColor(context.sourceColor, effect.color)
      }
      return

    case 'change_color_random':
      for (const target of targets) {
        if (target.zone !== 'board') continue
        if (getCardDefinition(target.definitionId).effects.some((candidate) => candidate.trigger === 'color_change_attempt')) {
          resolveTrigger(state, target.instanceId, 'color_change_attempt', random, chain)
          continue
        }
        target.color = random() < 0.5 ? context.sourceColor : otherColor(context.sourceColor)
      }
      return

    case 'change_color_and_power':
      for (const target of targets) {
        if (target.zone !== 'board') continue
        if (getCardDefinition(target.definitionId).effects.some((candidate) => candidate.trigger === 'color_change_attempt')) {
          resolveTrigger(state, target.instanceId, 'color_change_attempt', random, chain)
        } else {
          target.color = relationColor(context.sourceColor, effect.color)
        }
        applyPowerDelta(state, target, effect.amount ?? 0, random, chain)
      }
      return

    case 'swap_colors': {
      const source = getCard(state, context.sourceId)
      const target = targets[0]
      if (source?.zone === 'board' && target?.zone === 'board') {
        const protectedCards = [source, target].filter((card) => getCardDefinition(card.definitionId).effects.some((candidate) => candidate.trigger === 'color_change_attempt'))
        if (protectedCards.length) {
          for (const card of protectedCards) resolveTrigger(state, card.instanceId, 'color_change_attempt', random, chain)
        } else [source.color, target.color] = [target.color, source.color]
      }
      return
    }

    case 'destroy':
      for (const target of targets) destroyCard(state, target, random, chain, context.sourceId)
      return

    case 'destroy_and_move_self': {
      const target = targets[0]
      const source = getCard(state, context.sourceId)
      const position = target ? boardPosition(state, target.instanceId) : null
      if (!target || position === null || !source || source.zone !== 'board') return
      destroyCard(state, target, random, chain, context.sourceId)
      if (source.zone === 'board' && state.board[position] === null) {
        const oldPosition = boardPosition(state, source.instanceId)
        if (oldPosition !== null) state.board[oldPosition] = null
        state.board[position] = source
      }
      return
    }

    case 'destroy_and_absorb': {
      const target = targets[0]
      const source = getCard(state, context.sourceId)
      if (!target || !source || target.zone !== 'board' || source.zone !== 'board') return
      const power = target.currentPower
      destroyCard(state, target, random, chain, context.sourceId)
      if (source.zone === 'board') {
        applyPowerDelta(state, source, power, random, chain)
      }
      return
    }

    case 'transfer_power_to_destroyer': {
      const target = targets[0]
      const source = getCard(state, context.sourceId)
      if (!source || !target || target.zone !== 'board') return
      applyPowerDelta(state, target, source.currentPower, random, chain)
      return
    }

    case 'move_self_to_random_empty': {
      const source = getCard(state, context.sourceId)
      if (!source || source.zone !== 'board') return
      const current = boardPosition(state, source.instanceId)
      const empty = state.board.flatMap((card, position) => card === null && position !== current ? [position] : [])
      if (!empty.length) return
      if (current !== null) state.board[current] = null
      state.board[empty[rollIndex(empty.length, random)]] = source
      return
    }

    case 'destroy_if_power_at_least':
      for (const target of targets) if (target.zone === 'board' && target.currentPower >= (effect.amount ?? 0)) destroyCard(state, target, random, chain, context.sourceId)
      return

    case 'create_card':
      if ((!effect.cardId && !effect.category) || !effect.destination) return
      {
        const options = CARD_CATALOG.filter((definition) => effect.cardId ? definition.id === effect.cardId : definition.category === effect.category)
        if (!options.length) return
        const definition = options[effect.cardId ? 0 : rollIndex(options.length, random)]
        addCreatedCard(state, definition.id, effect.destination, relationColor(context.sourceColor, effect.color), null, random, chain, context.powerAmount)
      }
      return

    case 'transform': {
      const target = targets[0]
      const choices = CARD_CATALOG.filter((definition) => definition.id !== target?.definitionId
        && (!effect.category || definition.category === effect.category))
      if (!target || !choices.length) return
      const definition = choices[rollIndex(choices.length, random)]
      target.definitionId = definition.id
      target.basePower = definition.basePower
      target.permanentPowerDelta = 0
      target.currentPower = definition.basePower
      if (context.powerAmount !== undefined) target.currentPower = context.powerAmount
      return
    }

    case 'draw_to_river':
      for (let count = 0; count < (effect.amount ?? 1) && state.pool.length > 0; count += 1) {
        const [card] = state.pool.splice(rollIndex(state.pool.length, random), 1)
        card.zone = 'river'
        state.river.push(card)
        pushEvent(state, { type: 'card_drawn', cardInstanceId: card.instanceId, message: `${getCardDefinition(card.definitionId).name} tirée dans la rivière` })
      }
      return

    case 'move_to_graveyard':
      for (const target of targets) {
        const card = takeFromZone(state, target.instanceId)
        if (!card || card.zone !== 'river') continue
        card.zone = 'graveyard'
        state.graveyard.push(card)
      }
      return

    case 'return_to_pool':
      for (const target of targets) {
        const position = boardPosition(state, target.instanceId)
        const card = position === null ? takeFromZone(state, target.instanceId) : state.board[position]
        if (!card || !['graveyard', 'board'].includes(card.zone)) continue
        if (position !== null) state.board[position] = null
        card.zone = 'pool'
        card.color = 'neutral'
        resetPower(card)
        state.pool.push(card)
      }
      return

    case 'resurrect': {
      const target = targets[0]
      if (!target || target.zone !== 'graveyard') return
      const emptyPositions = state.board.flatMap((entry, index) => entry === null ? [index] : [])
      if (emptyPositions.length === 0) return
      const card = takeFromZone(state, target.instanceId)
      if (!card) return
      const position = emptyPositions[rollIndex(emptyPositions.length, random)]
      resetPower(card)
      card.color = relationColor(context.sourceColor, effect.color)
      card.zone = 'board'
      state.board[position] = card
      pushEvent(state, { type: 'card_resurrected', cardInstanceId: card.instanceId, position, message: `${getCardDefinition(card.definitionId).name} ressuscitée` })
      return
    }
  }
}

function resolveWindow(state: GameState, trigger: 'turn_start' | 'turn_end', random: RandomSource, chain: ResolutionContext) {
  const resolved = new Set<string>()
  while (true) {
    const next = boardCards(state).find(({ card }) => !resolved.has(card.instanceId)
      && getCardDefinition(card.definitionId).effects.some((effect) => {
        if (effect.trigger !== trigger) return false
        return (effect.scope ?? 'owner_turn') === 'each_turn'
          || card.color === getPlayer(state, state.activePlayerId).color
      }))
    if (!next) return
    resolved.add(next.card.instanceId)
    resolveTrigger(state, next.card.instanceId, trigger, random, chain)
  }
}

function calculateScores(state: GameState): Record<string, number> {
  const scores = Object.fromEntries(state.players.map((player) => [player.id, 0])) as Record<string, number>
  for (const card of state.board) {
    if (!card || card.color === 'neutral') continue
    const owner = state.players.find((player) => player.color === card.color)
    if (owner) scores[owner.id] += card.currentPower
  }
  return scores
}

function finishIfNoLegalMove(state: GameState) {
  if (state.river.length > 0 && state.board.some((card) => card === null)) return
  state.status = 'finished'
  state.score = calculateScores(state)
  const [first, second] = state.players
  state.winnerId = state.score[first.id] === state.score[second.id]
    ? null
    : state.score[first.id] > state.score[second.id] ? first.id : second.id
  pushEvent(state, { type: 'game_finished', message: state.winnerId ? 'Partie terminée' : 'Partie nulle' })
}

/** Starts a match with two ten-card decks, one shared pool and a five-card river. */
export function createGame(input: CreateGameInput): GameState {
  const random = input.random ?? Math.random
  const definitionsById = new Map(CARD_CATALOG.map((definition) => [definition.id, definition]))
  const [firstInput, secondInput] = input.players

  if (!firstInput.id || !secondInput.id || firstInput.id === secondInput.id) throw new GameRuleError('A game needs two different players.')
  for (const player of input.players) {
    if (player.deckCardIds.length !== DECK_SIZE || new Set(player.deckCardIds).size !== DECK_SIZE) {
      throw new GameRuleError(`Each deck must contain ${DECK_SIZE} distinct cards.`)
    }
    for (const cardId of player.deckCardIds) {
      if (!definitionsById.has(cardId)) throw new GameRuleError(`Unknown card definition: ${cardId}`)
    }
  }

  const startingPlayerIndex = rollIndex(2, random)
  const players: [Player, Player] = [
    { ...firstInput, color: startingPlayerIndex === 0 ? 'blue' : 'red' },
    { ...secondInput, color: startingPlayerIndex === 1 ? 'blue' : 'red' },
  ]
  let nextInstanceNumber = 1
  const pool = shuffle(players.flatMap((player) => player.deckCardIds.map((id) => makeInstance(definitionsById.get(id)!, nextInstanceNumber++, 'pool'))), random)
  const river = pool.splice(0, INITIAL_RIVER_SIZE).map((card) => ({ ...card, zone: 'river' as const }))
  const state: GameState = {
    version: 1,
    rulesVersion: GAME_RULES_VERSION,
    cardCatalogVersion: CARD_CATALOG_VERSION,
    status: 'playing',
    players,
    activePlayerId: players[startingPlayerIndex].id,
    turnNumber: 1,
    board: Array.from({ length: BOARD_CELLS }, () => null),
    pool,
    river,
    graveyard: [],
    nextInstanceNumber,
    events: [{ type: 'turn_started', message: 'La partie commence' }],
    winnerId: null,
    score: Object.fromEntries(players.map((player) => [player.id, 0])),
  }

  resolveWindow(state, 'turn_start', random, { sourceId: '', sourceColor: 'neutral', sourcePosition: null, resolutions: 0 })
  recalculateContinuousEffects(state)
  finishIfNoLegalMove(state)
  return state
}

/** Plays one river card, resolves its effects and advances to the next player's turn. */
export function playCard(stateBeforeMove: GameState, input: PlayCardInput, random: RandomSource = Math.random): GameState {
  const state = structuredClone(stateBeforeMove)
  if (state.status !== 'playing') throw new GameRuleError('This game is already finished.')
  if (input.playerId !== state.activePlayerId) throw new GameRuleError('It is not this player’s turn.')
  getPlayer(state, input.playerId)
  if (!Number.isInteger(input.position) || input.position < 0 || input.position >= BOARD_CELLS) throw new GameRuleError('Board position is outside the grid.')
  if (state.board[input.position] !== null) throw new GameRuleError('Board position is already occupied.')

  const riverIndex = state.river.findIndex((card) => card.instanceId === input.instanceId)
  if (riverIndex < 0) throw new GameRuleError('Card is not available in the river.')
  const [card] = state.river.splice(riverIndex, 1)
  card.zone = 'board'
  card.color = getPlayer(state, input.playerId).color
  state.board[input.position] = card
  pushEvent(state, { type: 'card_played', cardInstanceId: card.instanceId, position: input.position, message: `${getCardDefinition(card.definitionId).name} jouée` })

  const chain: ResolutionContext = { sourceId: card.instanceId, sourceColor: card.color, sourcePosition: input.position, resolutions: 0 }
  resolveTrigger(state, card.instanceId, 'played', random, chain)
  recalculateContinuousEffects(state)

  resolveWindow(state, 'turn_end', random, chain)
  pushEvent(state, { type: 'turn_ended', message: `Fin du tour ${state.turnNumber}` })
  const currentPlayerIndex = state.players.findIndex((player) => player.id === state.activePlayerId)
  const nextPlayer = state.players[(currentPlayerIndex + 1) % state.players.length]
  state.activePlayerId = nextPlayer.id
  state.turnNumber += 1

  if (state.pool.length > 0) {
    const [drawnCard] = state.pool.splice(rollIndex(state.pool.length, random), 1)
    drawnCard.zone = 'river'
    state.river.push(drawnCard)
    pushEvent(state, { type: 'card_drawn', cardInstanceId: drawnCard.instanceId, message: `${getCardDefinition(drawnCard.definitionId).name} tirée dans la rivière` })
  }

  resolveWindow(state, 'turn_start', random, chain)
  recalculateContinuousEffects(state)
  finishIfNoLegalMove(state)
  if (state.status === 'playing') pushEvent(state, { type: 'turn_started', message: `Tour ${state.turnNumber}` })
  return state
}

export function scoreGame(state: GameState): Record<string, number> {
  return calculateScores(state)
}

export function getLegalMoves(state: GameState, playerId: string): Array<{ instanceId: string; position: number }> {
  if (state.status !== 'playing' || state.activePlayerId !== playerId) return []
  const emptyPositions = state.board.flatMap((card, position) => card === null ? [position] : [])
  return state.river.flatMap((card) => emptyPositions.map((position) => ({ instanceId: card.instanceId, position })))
}

export function getDefinitionForInstance(card: CardInstance): CardDefinition {
  return getCardDefinition(card.definitionId)
}
