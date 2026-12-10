import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { supabase } from '../../lib/supabase'

type AuthStatus = 'checking' | 'authenticated' | 'guest'

export default function ProtectedRoute() {
  const location = useLocation()
  const [status, setStatus] = useState<AuthStatus>('checking')

  useEffect(() => {
    const client = supabase
    if (!client) {
      setStatus('guest')
      return
    }

    let active = true
    const updateStatus = (session: Awaited<ReturnType<typeof client.auth.getSession>>['data']['session']) => {
      if (active) setStatus(session && !session.user.is_anonymous ? 'authenticated' : 'guest')
    }

    void client.auth.getSession().then(({ data, error }) => {
      if (error) {
        if (active) setStatus('guest')
        return
      }
      updateStatus(data.session)
    }).catch(() => {
      if (active) setStatus('guest')
    })

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => updateStatus(session))

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  if (status === 'checking') return <main data-testid="lobby-loading" aria-busy="true" />
  if (status === 'guest') return <Navigate to={`/login?next=${encodeURIComponent(`${location.pathname}${location.search}`)}`} replace />
  return <Outlet />
}