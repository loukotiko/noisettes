import boisson from './cards/boisson.json' with { type: 'json' }
import ko from './cards/ko.json' with { type: 'json' }
import traitres from './cards/traitres.json' with { type: 'json' }
import animaux from './cards/animaux.json' with { type: 'json' }
import boost from './cards/boost.json' with { type: 'json' }
import magiciens from './cards/magiciens.json' with { type: 'json' }
import reserve from './cards/reserve.json' with { type: 'json' }
import type { CardDefinition } from './types.ts'

/** Declarative catalogue. Card behaviour lives in the effect interpreter, never in per-card callbacks. */
const categories = [
  { name: 'Boisson', cards: boisson },
  { name: 'KO', cards: ko },
  { name: 'Traîtres', cards: traitres },
  { name: 'Animaux', cards: animaux },
  { name: 'Boost', cards: boost },
  { name: 'Magiciens', cards: magiciens },
  { name: 'Réserve', cards: reserve },
] as const

export const CARD_CATALOG = categories.flatMap(({ name: category, cards }) =>
  cards.map((card) => ({ ...card, category })),
) as CardDefinition[]
export const CARD_CATALOG_VERSION = 3

const triggers = new Set(['played', 'turn_start', 'turn_end', 'destroying', 'destroyed', 'created', 'continuous', 'color_change_attempt', 'power_modified'])
const operations = new Set(['modify_power', 'change_color', 'change_color_random', 'change_color_and_power', 'swap_colors', 'destroy', 'destroy_and_move_self', 'destroy_if_power_at_least', 'destroy_and_absorb', 'transfer_power_to_destroyer', 'move_self_to_random_empty', 'create_card', 'transform', 'draw_to_river', 'move_to_graveyard', 'return_to_pool', 'resurrect'])
const targets = new Set(['self', 'adjacent_allies', 'adjacent_enemies', 'adjacent_board', 'random_adjacent', 'all_allies', 'all_enemies', 'all_board', 'random_ally', 'random_enemy', 'random_board', 'random_river', 'random_graveyard', 'adjacent_weakest', 'destroyer', 'all_animals'])
const relations = new Set(['owner', 'opponent', 'neutral'])
const destinations = new Set(['board', 'river'])

function validateCatalog(catalog: CardDefinition[]) {
  const ids = new Set<string>()
  for (const card of catalog) {
    if (!card.id || ids.has(card.id)) throw new Error(`Card IDs must be present and unique: ${card.id}`)
    if (!card.name || !card.description || !Number.isInteger(card.basePower)) {
      throw new Error(`Invalid card definition: ${card.id}`)
    }
    ids.add(card.id)
  }

  for (const card of catalog) {
    for (const effect of card.effects) {
      if (!triggers.has(effect.trigger) || !operations.has(effect.operation)) throw new Error(`Unsupported effect in ${card.id}`)
      if (effect.target && !targets.has(effect.target)) throw new Error(`Unsupported target in ${card.id}`)
      if (effect.scope && !['owner_turn', 'each_turn'].includes(effect.scope)) throw new Error(`Unsupported turn scope in ${card.id}`)
      if (effect.color && !relations.has(effect.color)) throw new Error(`Unsupported color relation in ${card.id}`)
      if (effect.destination && !destinations.has(effect.destination)) throw new Error(`Unsupported destination in ${card.id}`)
      if (effect.category && !categories.some(({ name }) => name === effect.category)) throw new Error(`Unknown effect category in ${card.id}: ${effect.category}`)
      if (effect.perTarget && (effect.trigger !== 'continuous' || effect.operation !== 'modify_power')) throw new Error(`Per-target scaling is only supported for continuous power effects in ${card.id}`)
      if (effect.operation === 'create_card' && effect.cardId && !ids.has(effect.cardId)) {
        throw new Error(`Created card does not exist: ${effect.cardId ?? '(missing ID)'}`)
      }
      if (effect.operation === 'create_card' && !effect.cardId && !effect.category) throw new Error(`Card creation needs a card ID or category in ${card.id}`)
      if (effect.operation === 'modify_power' && !Number.isInteger(effect.amount)) throw new Error(`Power effect needs an integer amount in ${card.id}`)
      if (effect.operation === 'draw_to_river' && (!Number.isInteger(effect.amount) || effect.amount! < 1)) {
        throw new Error(`Draw effect needs a positive integer amount in ${card.id}`)
      }
      if (effect.operation === 'create_card' && !effect.destination) throw new Error(`Card creation needs a destination in ${card.id}`)
      if (effect.operation === 'move_to_graveyard' && effect.target !== 'random_river') throw new Error(`Discard effects must select a river card in ${card.id}`)
      if (effect.operation === 'return_to_pool' && !['random_graveyard', 'random_adjacent'].includes(effect.target ?? '')) throw new Error(`Return effects need a graveyard or adjacent target in ${card.id}`)
      if (effect.operation === 'resurrect' && (effect.target !== 'random_graveyard' || effect.destination !== 'board')) {
        throw new Error(`Resurrection must move a graveyard card to the board in ${card.id}`)
      }
      if (effect.trigger === 'continuous' && effect.operation !== 'modify_power') {
        throw new Error(`Continuous effects must be power modifiers in ${card.id}`)
      }
      if (effect.trigger === 'continuous' && effect.target?.startsWith('random_')) {
        throw new Error(`Continuous effects cannot have random targets: ${card.id}`)
      }
    }
  }
}

validateCatalog(CARD_CATALOG)
const definitionsById = new Map(CARD_CATALOG.map((card) => [card.id, card]))

export function getCardDefinition(cardId: string): CardDefinition {
  const definition = definitionsById.get(cardId)
  if (!definition) throw new Error(`Unknown card definition: ${cardId}`)
  return definition
}
