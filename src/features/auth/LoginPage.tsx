import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { supabase } from '../../lib/supabase'

function safeReturnPath(value: string | null) {
  return value?.startsWith('/') && !value.startsWith('//') ? value : '/lobby'
}

export default function LoginPage() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const nextPath = safeReturnPath(searchParams.get('next'))
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    const client = supabase
    if (!client) return

    let active = true
    const redirectIfAuthenticated = (session: Awaited<ReturnType<typeof client.auth.getSession>>['data']['session']) => {
      if (session && !session.user.is_anonymous) navigate(nextPath, { replace: true })
    }

    void client.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) setErrorMessage(t('auth.sessionError'))
      redirectIfAuthenticated(data.session)
    })

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      if (active) redirectIfAuthenticated(session)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [navigate, nextPath, t])

  async function handleGoogleSignIn() {
    const client = supabase
    if (!client) {
      setErrorMessage(t('auth.supabaseMissing'))
      return
    }

    setIsLoading(true)
    setErrorMessage('')
    const callbackUrl = new URL('/login', window.location.origin)
    callbackUrl.searchParams.set('next', nextPath)

    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callbackUrl.toString() },
    })

    if (error) {
      setErrorMessage(t('auth.signInError'))
      setIsLoading(false)
    }
  }

  return (
    <>
      <header className="topbar">
        <Link className="wordmark" to="/" aria-label={t('common.homeAria')}><span className="wordmark-mark">T</span> {t('common.brand')}</Link>
      </header>
      <main className="login-view">
        <section className="login-panel" aria-labelledby="login-title">
          <p className="eyebrow">{t('auth.eyebrow')}</p>
          <h1 id="login-title">{t('auth.title')}</h1>
          <button className="button button-dark" type="button" data-testid="sign-in-google" onClick={handleGoogleSignIn} disabled={isLoading || !supabase}>
            {isLoading ? t('auth.loading') : t('auth.signIn')}
          </button>
          <p className={`feedback${errorMessage ? ' is-error' : ''}`} role="status" aria-live="polite">{errorMessage}</p>
        </section>
      </main>
      <footer><span>{t('common.footerBrand')} <span className="footer-dot">●</span> {t('home.footerTag')}</span></footer>
    </>
  )
}