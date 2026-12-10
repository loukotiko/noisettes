import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import AppLayout from '../../components/AppLayout'
import { loadCatalogue } from '../catalogue/catalogue'
import type { CatalogueCard } from '../catalogue/types'
import { saveDeck } from './decks'

type CatalogueState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; cards: CatalogueCard[] }

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export default function DeckBuilderPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestedNextPath = searchParams.get('next')
  const nextPath = requestedNextPath?.startsWith('/') && !requestedNextPath.startsWith('//')
    ? requestedNextPath
    : null
  const [catalogueState, setCatalogueState] = useState<CatalogueState>({ status: 'loading' })
  const [selectedCardIds, setSelectedCardIds] = useState<Set<string>>(() => new Set())
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [deckName, setDeckName] = useState('')

  useEffect(() => {
    let active = true

    void loadCatalogue()
      .then((cards) => {
        if (active) setCatalogueState({ status: 'loaded', cards })
      })
      .catch(() => {
        if (active) setCatalogueState({ status: 'error' })
      })

    return () => {
      active = false
    }
  }, [])

  function toggleCard(cardId: string) {
    setSelectedCardIds((current) => {
      const next = new Set(current)
      if (next.has(cardId)) {
        next.delete(cardId)
      } else if (next.size < 10) {
        next.add(cardId)
      }
      return next
    })
    setSaveStatus('idle')
  }

  async function handleSaveDeck() {
    if (deckName.trim().length === 0 || selectedCardIds.size !== 10 || saveStatus === 'saving') return

    setSaveStatus('saving')
    try {
      await saveDeck(deckName, [...selectedCardIds])
      setSaveStatus('saved')
      if (nextPath) navigate(nextPath, { replace: true })
    } catch {
      setSaveStatus('error')
    }
  }

  return (
    <AppLayout>
      <main className="deck-builder-page" data-testid="deck-builder" aria-busy={catalogueState.status === 'loading' || saveStatus === 'saving'}>
        <section aria-labelledby="deck-builder-title">
          <div className="deck-builder-heading">
            <div>
              <p className="eyebrow">{t('deckBuilder.eyebrow')}</p>
              <h1 id="deck-builder-title">{t('deckBuilder.title')}</h1>
            </div>
            <div className="deck-actions">
              <span><span data-testid="selected-card-count">{selectedCardIds.size}</span> / 10</span>
              <button
                className="button button-dark"
                type="button"
                data-testid="save-deck"
                disabled={deckName.trim().length === 0 || selectedCardIds.size !== 10 || saveStatus === 'saving' || saveStatus === 'saved'}
                onClick={handleSaveDeck}
              >
                {saveStatus === 'saving' ? t('deckBuilder.saving') : t('deckBuilder.save')}
              </button>
            </div>
          </div>
          <div className="deck-name-field">
            <label htmlFor="deck-name">{t('deckBuilder.nameLabel')}</label>
            <input
              id="deck-name"
              name="deck-name"
              type="text"
              data-testid="deck-name"
              maxLength={40}
              required
              value={deckName}
              onChange={(event) => {
                setDeckName(event.target.value)
                setSaveStatus('idle')
              }}
            />
          </div>
          {catalogueState.status === 'loading' && <p className="feedback" role="status">{t('deckBuilder.loading')}</p>}
          {catalogueState.status === 'error' && <p className="feedback is-error" role="status">{t('deckBuilder.catalogueError')}</p>}
          {catalogueState.status === 'loaded' && catalogueState.cards.length === 0 && <p className="feedback" role="status">{t('deckBuilder.catalogueEmpty')}</p>}
          {saveStatus === 'saved' && <p className="feedback" data-testid="saved-deck" role="status">{t('deckBuilder.saved')}</p>}
          {saveStatus === 'error' && <p className="feedback is-error" role="status">{t('deckBuilder.saveError')}</p>}
          {catalogueState.status === 'loaded' && catalogueState.cards.length > 0 && (
            <div className="deck-grid">
              {catalogueState.cards.map((card) => {
                const isSelected = selectedCardIds.has(card.id)
                return (
                  <article className={`deck-card${isSelected ? ' is-selected' : ''}`} key={card.id} data-testid="deck-card" data-card-id={card.id}>
                    <img src={card.imageUrl} alt={card.name} loading="lazy" />
                    <div className="deck-card-copy">
                      <h2>{card.name}</h2>
                      <p>{card.description}</p>
                      <button
                        className="button button-dark deck-card-select"
                        type="button"
                        data-testid={`select-card-${card.id}`}
                        aria-pressed={isSelected}
                        disabled={(!isSelected && selectedCardIds.size === 10) || saveStatus === 'saved'}
                        onClick={() => toggleCard(card.id)}
                      >
                        {isSelected ? t('deckBuilder.remove') : t('deckBuilder.choose')}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </main>
    </AppLayout>
  )
}
