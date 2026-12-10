import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { loadCatalogue } from './catalogue'
import type { CatalogueCard } from './types'

type CatalogueState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; cards: CatalogueCard[] }

export default function CataloguePage() {
  const { t } = useTranslation()
  const [state, setState] = useState<CatalogueState>({ status: 'loading' })

  useEffect(() => {
    let active = true

    void loadCatalogue()
      .then((cards) => {
        if (active) setState({ status: 'loaded', cards })
      })
      .catch(() => {
        if (active) setState({ status: 'error' })
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <>
      <header className="topbar">
        <div className="wordmark"><span className="wordmark-mark">T</span> {t('common.brand')}</div>
      </header>
      <main className="catalogue-page" data-testid="catalogue" aria-busy={state.status === 'loading'}>
        <section aria-labelledby="catalogue-title">
          <div className="catalogue-heading">
            <div>
              <p className="eyebrow">{t('catalogue.eyebrow')}</p>
              <h1 id="catalogue-title">{t('catalogue.title')}</h1>
            </div>
            <Link className="button button-dark" to="/decks/new" data-testid="create-deck">{t('catalogue.createDeck')}</Link>
          </div>
          {state.status === 'loading' && <p className="feedback" role="status">{t('catalogue.loading')}</p>}
          {state.status === 'error' && <p className="feedback is-error" role="status">{t('catalogue.error')}</p>}
          {state.status === 'loaded' && state.cards.length === 0 && <p className="feedback" role="status">{t('catalogue.empty')}</p>}
          {state.status === 'loaded' && state.cards.length > 0 && (
            <div className="catalogue-grid">
              {state.cards.map((card) => (
                <article className="catalogue-card" key={card.id} data-testid="catalogue-card" data-card-id={card.id}>
                  <div data-testid={`catalogue-card-${card.id}`}>
                    <img src={card.imageUrl} alt={card.name} loading="lazy" />
                    <div className="catalogue-card-copy">
                      <h2>{card.name}</h2>
                      <p data-testid="card-description">{card.description}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
      <footer><span>{t('common.footerBrand')} <span className="footer-dot">●</span> {t('catalogue.footerTag')}</span></footer>
    </>
  )
}