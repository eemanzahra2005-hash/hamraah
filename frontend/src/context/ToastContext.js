// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { createContext } from 'react'

// Toast notifications channel: ToastProvider puts
// { showToast, success, error, info, warning, dismiss } into it; any component
// calls them through the useToast() hook.
export const ToastContext = createContext(null)
