import { useSyncExternalStore } from 'react'
import { connect, connection } from '../services/api'

export function useConnection() {
  const mode = useSyncExternalStore(
    (cb) => connection.subscribe(cb),
    () => connection.mode,
  )
  return {
    mode,
    reason: connection.reason,
    baseUrl: connection.baseUrl,
    configured: connection.configured,
    isDemo: mode === 'demo',
    isLive: mode === 'live',
    isConnecting: mode === 'connecting',
    retry: connect,
  }
}
