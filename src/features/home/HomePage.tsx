import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'

export default function HomePage() {
  const { t } = useTranslation()

  return (
    <>
      <header className="topbar">
        <Link className="wordmark" to="/" aria-label={t('common.homeAria')}><span className="wordmark-mark">T</span> {t('common.brand')}</Link>
        <Link className="button button-dark" to="/collection" data-testid="open-collection-menu">{t('home.collection')}</Link>
        <Link className="button button-dark" to="/login?next=%2Flobby" data-testid="open-login">{t('home.login')} <span aria-hidden="true">→</span></Link>
      </header>
      <main data-testid="home-page">
        <section className="intro" aria-labelledby="page-title">
          <div className="intro-copy">
            <p className="eyebrow">{t('home.eyebrow')}</p>
            <h1 id="page-title">{t('home.titleFirst')}<br />{t('home.titleSecond')}<span className="title-period">.</span></h1>
            <p className="lede">{t('home.description')}</p>
            <Link className="button button-dark" to="/collection" data-testid="open-collection-home">{t('home.collection')}</Link>
          </div>
          <div className="turn-stamp" aria-hidden="true"><span>TON</span><strong>TOUR</strong><i>↘</i></div>
        </section>
        <section className="architecture" aria-label={t('home.architectureAria')}>
          <div className="architecture-heading"><p className="eyebrow">{t('home.architectureEyebrow')}</p><p>{t('home.architectureSummary')}</p></div>
          <div className="stack-list">
            <div><span className="stack-index">01</span><span className="stack-name">Netlify</span><span className="stack-role">{t('home.hostingRole')}</span><span className="stack-mark">↗</span></div>
            <div><span className="stack-index">02</span><span className="stack-name">Supabase</span><span className="stack-role">{t('home.supabaseRole')}</span><span className="stack-mark">↗</span></div>
            <div><span className="stack-index">03</span><span className="stack-name">Postgres RPC</span><span className="stack-role">{t('home.rulesRole')}</span><span className="stack-mark">↗</span></div>
          </div>
        </section>
      </main>
      <footer><span>{t('common.footerBrand')} <span className="footer-dot">●</span> {t('home.footerTag')}</span><a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">{t('home.dashboardLink')} ↗</a></footer>
    </>
  )
}