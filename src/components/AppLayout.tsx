import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import packageJson from '../../package.json'
import AccountMenu from './AccountMenu'

type AppLayoutProps = {
  children: ReactNode
}

export default function AppLayout({ children }: AppLayoutProps) {
  const { t } = useTranslation()

  return (
    <>
      <header className="topbar">
        <Link className="wordmark" to="/" aria-label={t('common.homeAria')}>
          <span className="wordmark-name">{t('common.brand')}</span>
        </Link>
        <nav className="site-nav" aria-label={t('common.mainNavigation')}>
          <Link className="site-nav-link" to="/collection" data-testid="open-collection-menu">{t('common.collection')}</Link>
          <Link className="site-nav-play" to="/login?next=%2Flobby" data-testid="open-login">{t('common.play')} <span aria-hidden="true">↗</span></Link>
        </nav>
        <AccountMenu />
      </header>
      {children}
      <footer><span>Version {packageJson.version}</span></footer>
    </>
  )
}
