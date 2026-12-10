import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { SavedDeck } from '../decks/decks'

type DeckSelectionProps = {
  decks: SavedDeck[]
  confirmLabel: string
  confirmTestId: string
  onConfirm: (deckId: string) => Promise<void>
}

export default function DeckSelection({ decks, confirmLabel, confirmTestId, onConfirm }: DeckSelectionProps) {
  const { t } = useTranslation()
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null)
  const [isConfirming, setIsConfirming] = useState(false)
  const [hasError, setHasError] = useState(false)

  async function handleConfirm() {
    if (!selectedDeckId || isConfirming) return

    setIsConfirming(true)
    setHasError(false)
    try {
      await onConfirm(selectedDeckId)
    } catch {
      setHasError(true)
      setIsConfirming(false)
    }
  }

  return (
    <section className="lobby deck-selection" aria-labelledby="deck-selection-title" data-testid="deck-selection">
      <div className="lobby-heading">
        <div><p className="eyebrow">{t('deckSelection.eyebrow')}</p><h2 id="deck-selection-title">{t('deckSelection.title')}</h2></div>
      </div>
      <div className="deck-options">
        {decks.map((deck) => (
          <button
            className="deck-option"
            key={deck.id}
            type="button"
            data-testid={`deck-option-${deck.id}`}
            aria-pressed={selectedDeckId === deck.id}
            disabled={isConfirming}
            onClick={() => setSelectedDeckId(deck.id)}
          >
            {deck.name}
          </button>
        ))}
      </div>
      {hasError && <p className="feedback is-error" role="status">{t('deckSelection.error')}</p>}
      <button
        className="button button-red"
        type="button"
        data-testid={confirmTestId}
        disabled={!selectedDeckId || isConfirming}
        onClick={handleConfirm}
      >
        {confirmLabel}
      </button>
    </section>
  )
}