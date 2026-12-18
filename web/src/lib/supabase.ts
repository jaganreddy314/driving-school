import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && key)

// Placeholder values keep the import safe; App shows a setup screen when not configured.
export const supabase = createClient(url || 'http://localhost', key || 'missing-key', {
  auth: {
    // Stay signed in on this device until signing out.
    persistSession: true,
    autoRefreshToken: true,
    // For the confirm-email and password-reset links.
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
})

/** Supabase errors are plain objects; turn them into Errors with a readable message. */
export function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}
