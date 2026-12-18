// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useContext } from 'react'
import { ProviderContext } from '../context/ProviderContext'

// Day 10: const { profile, approved, isOnline, setOnline, offer, ... } = useProvider()
// Only works inside <ProviderProvider> (the /provider pages).
export function useProvider() {
  const context = useContext(ProviderContext)
  if (!context) throw new Error('useProvider must be used inside <ProviderProvider>')
  return context
}
