import { useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { supabase } from '../lib/supabase'
import { useAuthUser } from '../features/auth/useAuthUser'

function getInitials(user: User | null) {
  const fullName = user?.user_metadata?.full_name
  const name = typeof fullName === 'string' ? fullName : user?.email ?? '?'
  return String(name).trim().slice(0, 1).toUpperCase() || '?'
}

export default function AccountMenu() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const menuRef = useRef<HTMLDetailsElement>(null)
  const { user } = useAuthUser()
  const [signOutError, setSignOutError] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)

  async function handleSignOut() {
    if (!supabase || isSigningOut) return

    setIsSigningOut(true)
    setSignOutError(false)
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    setIsSigningOut(false)

    if (error) {
      setSignOutError(true)
      return
    }

    if (menuRef.current) menuRef.current.open = false
    navigate('/', { replace: true })
  }

  const isOnline = user !== null
  const avatarUrl = typeof user?.user_metadata?.avatar_url === 'string'
    ? user.user_metadata.avatar_url
    : null
  const fullName = typeof user?.user_metadata?.full_name === 'string'
    ? user.user_metadata.full_name
    : null

  return (
    <div className={`account-menu${isOnline ? ' is-online' : ' is-offline'}`}>
      <span className="account-presence" role="status" aria-live="polite">
        <span className="presence-dot" aria-hidden="true" />
        {isOnline ? t('account.online') : t('account.offline')}
      </span>
      <details className="account-dropdown" ref={menuRef}>
        <summary className="account-trigger" aria-label={t('account.openMenu')}>
          <span className="account-avatar" aria-hidden="true">
            {avatarUrl ? <img src={avatarUrl} alt="" /> : getInitials(user)}
          </span>
          <span className="account-chevron" aria-hidden="true">⌄</span>
        </summary>
        <div className="account-panel">
          <div className="account-panel-heading">
            <span className="account-avatar account-avatar-large" aria-hidden="true">
              {avatarUrl ? <img src={avatarUrl} alt="" /> : getInitials(user)}
            </span>
            <div className="account-identity">
              <strong>{fullName ?? (isOnline ? user.email : t('account.guest'))}</strong>
              <span className="account-panel-presence">{isOnline ? t('account.online') : t('account.offline')}</span>
            </div>
          </div>
          <div className="account-menu-items">
            <button type="button" className="account-menu-item is-unavailable" disabled>
              <span>{t('account.profile')}</span><span className="coming-soon">{t('account.comingSoon')}</span>
            </button>
            <button type="button" className="account-menu-item is-unavailable" disabled>
              <span>{t('account.statistics')}</span><span className="coming-soon">{t('account.comingSoon')}</span>
            </button>
          </div>
          <div className="account-menu-bottom">
            {isOnline ? (
              <button type="button" className="account-menu-item account-signout" onClick={handleSignOut} disabled={isSigningOut}>
                {isSigningOut ? t('account.signingOut') : t('account.signOut')}
              </button>
            ) : (
              <Link className="account-menu-item account-signin" to="/login?next=%2Flobby" onClick={() => { if (menuRef.current) menuRef.current.open = false }}>
                {t('account.signIn')}
              </Link>
            )}
          </div>
          {signOutError && <p className="account-error" role="alert">{t('account.signOutError')}</p>}
        </div>
      </details>
    </div>
  )
}
