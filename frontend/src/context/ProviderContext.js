// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { createContext } from 'react'

// Day 10: everything the provider portal shares between its pages: the
// profile (approval status), online/offline, the dashboard numbers with the
// running job, the incoming job offer and the GPS sync. ProviderProvider
// fills it; pages read it with useProvider().
export const ProviderContext = createContext(null)
