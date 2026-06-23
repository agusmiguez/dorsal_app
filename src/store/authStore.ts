import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import type { User, Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

// ─── Types ────────────────────────────────────────────────────────────────────

interface AuthState {
  user: User | null
  session: Session | null
  loading: boolean

  // Actions
  initialize: () => Promise<() => void>
  signOut: () => Promise<void>
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useAuthStore = create<AuthState>()(
  devtools(
    (set) => ({
      user: null,
      session: null,
      loading: true,

      /**
       * Call once in App.tsx (useEffect).
       * Loads the current session and subscribes to auth state changes.
       * Returns the unsubscribe function — call it in the useEffect cleanup.
       */
      initialize: async () => {
        const {
          data: { session },
        } = await supabase.auth.getSession()

        set(
          { session, user: session?.user ?? null, loading: false },
          false,
          'auth/initialize'
        )

        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
          set(
            { session, user: session?.user ?? null },
            false,
            'auth/stateChange'
          )
        })

        return () => subscription.unsubscribe()
      },

      signOut: async () => {
        await supabase.auth.signOut()
        set({ user: null, session: null }, false, 'auth/signOut')
      },
    }),
    { name: 'DorsalAuth' }
  )
)
