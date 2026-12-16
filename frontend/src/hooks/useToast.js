// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useContext } from 'react'
import { ToastContext } from '../context/ToastContext'

// const toast = useToast(); toast.success('Saved'); toast.error('Failed')
export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside <ToastProvider>')
  return context
}
