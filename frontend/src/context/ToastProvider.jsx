// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Toasts } from '../components/Toasts/Toasts'
import { ToastContext } from './ToastContext'

let nextId = 1

// Small pop-up messages ("Welcome back, Ayesha"). Any component can call
// toast.success('...') without knowing where the toasts are drawn: the
// provider keeps the list in state and renders <Toasts /> once.
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timers = useRef(new Map()) // toast id -> timeout id

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((toast) => toast.id !== id))
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
  }, [])

  // variant: 'success' | 'danger' | 'warning' | 'info'
  // Day 13: action = an optional button, e.g. { label: 'Refresh', onClick }
  // (the PWA's "New version available" toast). duration 0 = stays until
  // the user closes it or presses the button.
  const showToast = useCallback(
    ({ title, message, variant = 'info', duration = 4500, action }) => {
      const id = nextId++
      // Keep at most 4 on screen: drop the oldest
      setToasts((list) => [...list.slice(-3), { id, title, message, variant, action }])
      if (duration > 0) {
        timers.current.set(
          id,
          setTimeout(() => dismiss(id), duration),
        )
      }
      return id
    },
    [dismiss],
  )

  // Clear every timer when the app unmounts
  useEffect(() => {
    const map = timers.current
    return () => map.forEach((timeout) => clearTimeout(timeout))
  }, [])

  const value = useMemo(
    () => ({
      showToast,
      dismiss,
      success: (message, title = 'Done') => showToast({ message, title, variant: 'success' }),
      error: (message, title = 'Something went wrong') =>
        showToast({ message, title, variant: 'danger', duration: 6500 }),
      warning: (message, title = 'Heads up') => showToast({ message, title, variant: 'warning' }),
      info: (message, title = 'Info') => showToast({ message, title, variant: 'info' }),
    }),
    [showToast, dismiss],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Toasts toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  )
}
