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
  const [selectedCategory, setSelectedCategory] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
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
    if (saveStatus === 'saved' || saveStatus === 'saving') return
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

  const cards = catalogueState.status === 'loaded' ? catalogueState.cards : []
  const categories = [...new Set(cards.map((card) => card.category))]
  const normalizedQuery = searchQuery.trim().toLocaleLowerCase('fr')
  const visibleCards = cards.filter((card) =>
    (!selectedCategory || card.category === selectedCategory)
      && (!normalizedQuery || card.name.toLocaleLowerCase('fr').includes(normalizedQuery)),
  )
  const cardsById = new Map(cards.map((card) => [card.id, card]))
  const selectedCards = [...selectedCardIds].flatMap((cardId) => {
    const card = cardsById.get(cardId)
    return card ? [card] : []
  })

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
          </div>
          {catalogueState.status === 'loading' && <p className="feedback" role="status">{t('deckBuilder.loading')}</p>}
          {catalogueState.status === 'error' && <p className="feedback is-error" role="status">{t('deckBuilder.catalogueError')}</p>}
          {catalogueState.status === 'loaded' && catalogueState.cards.length === 0 && <p className="feedback" role="status">{t('deckBuilder.catalogueEmpty')}</p>}
          {saveStatus === 'saved' && <p className="feedback" data-testid="saved-deck" role="status">{t('deckBuilder.saved')}</p>}
          {saveStatus === 'error' && <p className="feedback is-error" role="status">{t('deckBuilder.saveError')}</p>}
          {catalogueState.status === 'loaded' && catalogueState.cards.length > 0 && (
            <div className="deck-builder-layout">
              <div className="deck-builder-main">
                <div className="deck-filter-bar">
                  <div className="deck-search">
                    <label htmlFor="deck-card-search">{t('deckBuilder.searchLabel')}</label>
                    <input
                      id="deck-card-search"
                      type="search"
                      placeholder={t('deckBuilder.searchPlaceholder')}
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                    />
                  </div>
                  <div className="deck-category-filters" role="group" aria-label={t('deckBuilder.filterLabel')}>
                    <button className={!selectedCategory ? 'is-active' : ''} type="button" aria-pressed={!selectedCategory} onClick={() => setSelectedCategory('')}>
                      {t('deckBuilder.filterAll')} <span>{cards.length}</span>
                    </button>
                    {categories.map((category) => (
                      <button className={selectedCategory === category ? 'is-active' : ''} type="button" key={category} aria-pressed={selectedCategory === category} onClick={() => setSelectedCategory(selectedCategory === category ? '' : category)}>
                        {category} <span>{cards.filter((card) => card.category === category).length}</span>
                      </button>
                    ))}
                  </div>
                </div>
                {visibleCards.length === 0 && <p className="feedback" role="status">{t('deckBuilder.noFilterResults')}</p>}
                {visibleCards.length > 0 && (
                  <div className="deck-grid">
                    {visibleCards.map((card) => {
                      const isSelected = selectedCardIds.has(card.id)
                      return (
                        <article className={`deck-card${isSelected ? ' is-selected' : ''}`} key={card.id} data-testid="deck-card" data-card-id={card.id}>
                          <button
                            className="deck-card-button"
                            type="button"
                            data-testid={`select-card-${card.id}`}
                            aria-pressed={isSelected}
                            disabled={(!isSelected && selectedCardIds.size === 10) || saveStatus === 'saved' || saveStatus === 'saving'}
                            onClick={() => toggleCard(card.id)}
                          >
                            <img src={card.imageUrl} alt="" loading="lazy" />
                            <span className="deck-card-copy">
                              <span className="deck-card-title-row">
                                <strong>{card.name}</strong>
                                <b aria-label={t('deckBuilder.power', { power: card.basePower })}>{card.basePower}</b>
                              </span>
                              <span className="deck-card-category">{card.category}</span>
                              <span className="deck-card-description">{card.description}</span>
                              <span className="deck-card-prompt">{isSelected ? '✓ ' : '+ '}{isSelected ? t('deckBuilder.remove') : t('deckBuilder.choose')}</span>
                            </span>
                          </button>
                        </article>
                      )
                    })}
                  </div>
                )}
              </div>
              <aside className="selected-deck" aria-labelledby="selected-deck-title">
                <div className="selected-deck-heading">
                  <div>
                    <p className="eyebrow">DECK</p>
                    <h2 id="selected-deck-title">{deckName.trim() || t('deckBuilder.selectedTitle')}</h2>
                  </div>
                  <strong data-testid="selected-card-count" aria-label={t('deckBuilder.selectedCount', { count: selectedCardIds.size })}>{selectedCardIds.size}<span> / 10</span></strong>
                </div>
                <div className="selected-deck-meter" aria-hidden="true"><span style={{ width: `${selectedCardIds.size * 10}%` }} /></div>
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
                {selectedCards.length === 0
                  ? <p className="selected-deck-empty">{t('deckBuilder.selectedEmpty')}</p>
                  : <ol className="selected-deck-list">
                    {selectedCards.map((card, index) => (
                      <li key={card.id}>
                        <button
                          type="button"
                          onClick={() => toggleCard(card.id)}
                          disabled={saveStatus === 'saving' || saveStatus === 'saved'}
                          aria-label={`${card.name} — ${t('deckBuilder.remove')}`}
                          title={card.description}
                          style={{ backgroundImage: `linear-gradient(90deg, rgba(255,254,250,.98) 0%, rgba(255,254,250,.94) 62%, rgba(255,254,250,.55) 100%), url("${card.imageUrl}")` }}
                        >
                          <span className="selected-deck-number">{String(index + 1).padStart(2, '0')}</span>
                          <span className="selected-deck-card-copy"><strong>{card.name}</strong></span>
                          <b aria-label={t('deckBuilder.power', { power: card.basePower })}>{card.basePower}</b>
                        </button>
                      </li>
                    ))}
                  </ol>}
                <p className="selected-deck-hint">{selectedCardIds.size === 10 ? t('deckBuilder.ready') : 10 - selectedCardIds.size === 1 ? t('deckBuilder.remainingOne') : t('deckBuilder.remainingMany', { count: 10 - selectedCardIds.size })}</p>
                <button
                  className="button button-dark selected-deck-save"
                  type="button"
                  data-testid="save-deck"
                  disabled={deckName.trim().length === 0 || selectedCardIds.size !== 10 || saveStatus === 'saving' || saveStatus === 'saved'}
                  onClick={handleSaveDeck}
                >
                  {saveStatus === 'saving' ? t('deckBuilder.saving') : t('deckBuilder.save')}
                </button>
              </aside>
            </div>
          )}
        </section>
      </main>
    </AppLayout>
  )
}
