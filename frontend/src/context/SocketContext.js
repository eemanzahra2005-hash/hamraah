// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { createContext } from 'react'

// The live connection "channel": SocketProvider puts { socket, connected }
// into it. Components never open their own socket; they share this one
// through the useSocket() / useSocketEvent() hooks.
export const SocketContext = createContext({ socket: null, connected: false })
