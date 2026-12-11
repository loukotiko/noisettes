import assert from 'node:assert/strict'
import test from 'node:test'
import { parseSavedDeck } from '../../src/features/decks/deck-validation.ts'

const tenCardDeck = () => ({
  id: 'deck-1',
  name: 'Deck valide',
  deck_cards: Array.from({ length: 10 }, (_, index) => ({ card_id: `rune-${index}` })),
})

test('parseSavedDeck accepts ten distinct card IDs', () => {
  const parsed = parseSavedDeck(tenCardDeck())
  assert.equal(parsed.cardIds.length, 10)
  assert.equal(new Set(parsed.cardIds).size, 10)
})

test('parseSavedDeck rejects duplicate card IDs even when there are ten rows', () => {
  const deck = tenCardDeck()
  deck.deck_cards[9].card_id = deck.deck_cards[0].card_id
  assert.throws(() => parseSavedDeck(deck), /10 cartes distinctes/)
})

test('parseSavedDeck rejects malformed and incomplete persisted data', () => {
  assert.throws(() => parseSavedDeck(null), /Données de deck invalides/)
  assert.throws(() => parseSavedDeck({ ...tenCardDeck(), deck_cards: [] }), /10 cartes/)
  const deck = tenCardDeck()
  deck.deck_cards[0] = { card_id: 42 }
  assert.throws(() => parseSavedDeck(deck), /Données de cartes/)
})
