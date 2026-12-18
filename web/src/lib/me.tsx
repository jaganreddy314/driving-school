import { createContext, useContext } from 'react'
import type { Profile } from './types'

/** The signed-in person's profile, available everywhere inside the app. */
export const MeContext = createContext<Profile | null>(null)

export function useMe() {
  const me = useContext(MeContext)
  if (!me) throw new Error('useMe outside MeContext')
  return { me, isAdmin: me.role === 'admin' }
}
