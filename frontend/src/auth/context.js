import { createContext, useContext } from 'react'

export const AuthContext = createContext({ session: null, user: null, signOut: async () => {} })

export function useAuth() {
  return useContext(AuthContext)
}
