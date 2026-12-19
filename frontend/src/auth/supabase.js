import { createClient } from '@supabase/supabase-js'

const env = import.meta.env ?? {}
export const supabaseUrl = env.VITE_SUPABASE_URL?.trim() ?? ''
export const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''
export const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

let client = null
export let supabaseInitError = null
if (supabaseConfigured) {
  try {
    client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
      },
    })
  } catch (error) {
    supabaseInitError = error
  }
}
export const supabase = client
