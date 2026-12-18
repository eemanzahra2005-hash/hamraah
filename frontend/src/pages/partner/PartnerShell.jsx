// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { PartnerProvider } from '../../context/PartnerProvider'

// Day 11: layout route of the whole partner portal (/partner/...), inside
// DashboardLayout. It wraps every partner page in PartnerProvider, so the
// business is loaded once and shared by the onboarding, the dashboard, the
// jobs and the profile. Loaded lazily: other roles never download it.
//
// The pages are lazy too; their own Suspense here keeps the shell (and the
// loaded business) mounted while the next page downloads.
export default function PartnerShell() {
  return (
    <PartnerProvider>
      <Suspense fallback={<PageSkeleton />}>
        <Outlet />
      </Suspense>
    </PartnerProvider>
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
