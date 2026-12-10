import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'

type AuthUserState = {
  user: User | null
  isLoading: boolean
}

export function useAuthUser(): AuthUserState {
  const [state, setState] = useState<AuthUserState>({ user: null, isLoading: true })

  useEffect(() => {
    const client = supabase
    if (!client) {
      setState({ user: null, isLoading: false })
      return
    }

    let active = true
    const updateUser = (nextUser: User | null) => {
      if (active) setState({ user: nextUser && !nextUser.is_anonymous ? nextUser : null, isLoading: false })
    }

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      updateUser(session?.user ?? null)
    })

    void client.auth.getSession().then(({ data, error }) => {
      updateUser(error ? null : data.session?.user ?? null)
    }).catch(() => updateUser(null))

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  return state
}
