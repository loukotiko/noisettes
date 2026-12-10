import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import AppLayout from '../../components/AppLayout'
import { useAuthUser } from '../auth/useAuthUser'
import { loadCatalogue } from '../catalogue/catalogue'

export default function HomePage() {
  const { t } = useTranslation()
  const { user, isLoading: isAuthLoading } = useAuthUser()
  const [cardCount, setCardCount] = useState<number | null>(null)
  const isLoggedIn = user !== null

  useEffect(() => {
    let active = true

    void loadCatalogue()
      .then((cards) => {
        if (active) setCardCount(cards.length)
      })
      .catch(() => {
        if (active) setCardCount(null)
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <AppLayout>
      <main className="home-hub" data-testid="home-page">
        <section className="home-card home-play-card" aria-labelledby="home-play-title">
          <div className="home-card-decoration" aria-hidden="true">01</div>
          <div className="home-card-content">
            <p className="eyebrow">{t('home.playEyebrow')}</p>
            <h1 id="home-play-title">{t('home.playTitle')}</h1>
            <p className="home-card-description">
              {isLoggedIn ? t('home.playDescriptionConnected') : t('home.playDescriptionGuest')}
            </p>
            {isLoggedIn ? (
              <Link className="button button-dark" to="/lobby" data-testid="open-play-home">
                {t('home.chooseDeck')} <span aria-hidden="true">↗</span>
              </Link>
            ) : (
              <Link className="button button-dark" to="/login?next=%2Flobby" data-testid="open-login-home">
                {isAuthLoading ? t('home.checkingAccount') : t('home.login')} <span aria-hidden="true">↗</span>
              </Link>
            )}
          </div>
          <span className="home-card-mark" aria-hidden="true">↗</span>
        </section>

        <section className="home-card home-collection-card" aria-labelledby="home-collection-title">
          <div className="home-card-decoration" aria-hidden="true">02</div>
          <div className="home-card-content">
            <p className="eyebrow">{t('home.collectionEyebrow')}</p>
            <h2 id="home-collection-title">{t('home.collectionTitle')}</h2>
            <p className="home-card-description">
              {cardCount === null ? t('home.collectionDescriptionFallback') : t('home.collectionDescription', { count: cardCount })}
            </p>
            <Link className="button button-outline" to="/collection" data-testid="open-collection-home">
              {t('home.browseCards')} <span aria-hidden="true">→</span>
            </Link>
          </div>
          <span className="home-card-mark collection-mark" aria-hidden="true">✳</span>
        </section>
      </main>
    </AppLayout>
  )
}
