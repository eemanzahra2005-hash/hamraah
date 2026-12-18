// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { ProviderProvider } from '../../context/ProviderProvider'
import { IncomingOfferModal } from './IncomingOfferModal'

// Day 10: layout route of the whole provider portal (/provider/...).
// It sits INSIDE DashboardLayout (so inside SocketProvider) and wraps every
// provider page in ProviderProvider: the online switch, the GPS sync and
// the job-offer modal live here, not in one page, so they keep working
// while the provider moves between the dashboard, earnings, profile...
// Loaded lazily, so customers never download the provider code.
//
// The pages are lazy too. Their OWN Suspense boundary here means a page
// that is still downloading shows a skeleton INSIDE the shell: the shell
// (and the GPS watch, the socket listeners, an open offer) stays mounted.
export default function ProviderShell() {
  return (
    <ProviderProvider>
      <Suspense fallback={<PageSkeleton />}>
        <Outlet />
      </Suspense>
      <IncomingOfferModal />
    </ProviderProvider>
  )
}

function PageSkeleton() {
  return (
    <div className="d-flex flex-column gap-3" aria-busy="true">
      <Skeleton width="35%" height={28} />
      <Skeleton height={110} radius="1.25rem" />
      <div className="card p-3">
        <SkeletonText lines={5} />
      </div>
    </div>
  )
}
