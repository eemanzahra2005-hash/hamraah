// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useContext, useEffect, useRef } from 'react'
import { SocketContext } from '../context/SocketContext'

// const { socket, connected } = useSocket()
export function useSocket() {
  return useContext(SocketContext)
}

// Custom hook: run `handler` every time the server sends `event`.
//
//   useSocketEvent('request:status', (event) => { if (event.requestId === id) reload() })
//
// The handler is kept in a ref, so a new arrow function on every render does
// NOT unsubscribe and re-subscribe; only a new socket or event name does.
// The cleanup removes the listener when the component unmounts (no leaks,
// no handler running for a page that is gone).
export function useSocketEvent(event, handler) {
  const { socket } = useContext(SocketContext)
  const handlerRef = useRef(handler)

  useEffect(() => {
    handlerRef.current = handler
  })

  useEffect(() => {
    if (!socket) return undefined
    const listener = (payload) => handlerRef.current(payload)
    socket.on(event, listener)
    return () => socket.off(event, listener)
  }, [socket, event])
}
