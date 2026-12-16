// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import api from '../api/axios'
import { createSocket } from '../api/socket'
import { selectCurrentUser } from '../features/auth/authSlice'
import { SocketContext } from './SocketContext'

// How many times we try to repair a refused connection (expired token)
const MAX_AUTH_RETRIES = 3

// ONE Socket.io connection for the logged-in user, shared by the whole
// dashboard (notification bell, request page, dashboard card).
// Mounted in DashboardLayout, so visitors on the landing page never connect.
export function SocketProvider({ children }) {
  const user = useSelector(selectCurrentUser)
  const userId = user?.id
  const [socket, setSocket] = useState(null)
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    if (!userId) return undefined

    const live = createSocket()
    let authRetries = 0
    let stopped = false

    // The socket is published to the context when it CONNECTS (an event,
    // not the effect body): pages only get a socket that can really talk.
    // socket.io keeps the page's listeners across reconnects.
    const onConnect = () => {
      authRetries = 0
      setSocket(live)
      setConnected(true)
    }
    const onDisconnect = () => setConnected(false)

    // The server refuses the handshake when the access token has expired.
    // socket.io does NOT retry by itself after a refusal (socket.active is
    // false), so we make one normal API call: the axios interceptor sees the
    // 401, refreshes the tokens (with its queue), and then we reconnect.
    // The auth callback in createSocket() then reads the NEW token.
    const onConnectError = async () => {
      setConnected(false)
      if (live.active || stopped || authRetries >= MAX_AUTH_RETRIES) return
      authRetries += 1
      try {
        await api.get('/auth/me')
        if (!stopped) live.connect()
      } catch {
        // Refresh failed too: the session is over (the interceptor logs out)
      }
    }

    live.on('connect', onConnect)
    live.on('disconnect', onDisconnect)
    live.on('connect_error', onConnectError)

    return () => {
      stopped = true
      live.off('connect', onConnect)
      live.off('disconnect', onDisconnect)
      live.off('connect_error', onConnectError)
      live.disconnect()
      setSocket(null)
      setConnected(false)
    }
  }, [userId])

  const value = useMemo(() => ({ socket, connected }), [socket, connected])
  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
}
