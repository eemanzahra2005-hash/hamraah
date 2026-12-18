// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getErrorMessage } from '../api/errors'
import { partnersApi } from '../api/partnersApi'
import { useToast } from '../hooks/useToast'
import { PartnerContext } from './PartnerContext'

// Day 11: the business of the logged-in partner, loaded ONCE for the whole
// portal (PartnerShell mounts this around every /partner page), so moving
// between pages does not fetch it again. Same idea as ProviderProvider.
//
// refresh() asks the server again (the status screen polls with it);
// setBusiness(partner) takes the answer of a PATCH or an upload directly,
// so the page shows the saved values without a second request.
export function PartnerProvider({ children }) {
  const toast = useToast()
  const [business, setBusiness] = useState(null)
  const [version, setVersion] = useState(0)
  // A failure is saved WITH the version it belongs to: "Try again" bumps the
  // version, so the old message disappears and the skeleton shows instead
  const [failure, setFailure] = useState({ version: -1, message: null })
  const refresh = useCallback(() => setVersion((value) => value + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    partnersApi
      .me(controller.signal)
      .then(setBusiness)
      .catch((error) => {
        if (!controller.signal.aborted) setFailure({ version, message: getErrorMessage(error) })
      })
    return () => controller.abort() // leaving the portal cancels the call
  }, [version])

  // Once loaded, a failed poll keeps the last good copy on screen
  const error = !business && failure.version === version ? failure.message : null
  const loading = !business && !error
  const status = business?.verificationStatus
  const approved = status === 'APPROVED'

  // The status screen's poll found the admin's decision: say it once,
  // whichever page is open (the gate then swaps the status screen for the page)
  const previous = useRef(status)
  useEffect(() => {
    if (previous.current && previous.current !== status) {
      if (status === 'APPROVED') toast.success('Your business is live on Hamraah.', 'Approved')
      if (status === 'REJECTED') toast.error('Open the status screen to see the reason.', 'Application needs changes')
    }
    previous.current = status
  }, [status, toast])

  // useMemo: a new object only when something changed (no useless re-renders)
  const value = useMemo(
    () => ({ business, loading, error, approved, refresh, setBusiness }),
    [business, loading, error, approved, refresh],
  )
  return <PartnerContext.Provider value={value}>{children}</PartnerContext.Provider>
}
