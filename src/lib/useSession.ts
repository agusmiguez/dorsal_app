import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

/**
 * Hook simple de sesión: lee la sesión actual de Supabase y se actualiza
 * cuando el usuario inicia o cierra sesión.
 *
 * `loading` es true hasta que sabemos si hay sesión o no — importante para
 * no parpadear el login antes de tiempo.
 */
export function useSession() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Si no hay config de Supabase, no hay sesión posible: terminamos el loading.
    if (!isSupabaseConfigured) {
      setLoading(false)
      return
    }

    let active = true

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return
      setSession(session)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  return { session, loading, isLoggedIn: Boolean(session) }
}
