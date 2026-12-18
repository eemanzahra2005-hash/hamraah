// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useContext } from 'react'
import { PartnerContext } from '../context/PartnerContext'

// Day 11: const { business, loading, error, approved, refresh, setBusiness } = usePartner()
// Only works inside <PartnerProvider> (the /partner pages).
export function usePartner() {
  const context = useContext(PartnerContext)
  if (!context) throw new Error('usePartner must be used inside <PartnerProvider>')
  return context
}
