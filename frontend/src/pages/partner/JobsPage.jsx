// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Link } from 'react-router-dom'
import { partnersApi } from '../../api/partnersApi'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { RequestList } from '../../components/RequestList/RequestList'
import { JOB_CHIPS } from '../../config/listFilters'
import { usePartner } from '../../hooks/usePartner'

// Day 11: /partner/jobs, every job done by this business's providers.
// GET /api/partners/me/requests?status=&service=&from=&to=&search=&sort=&order=&page=&limit=
// UI round "professional tables": the shared RequestList, LIVE (the backend
// now also sends request:status to the business owner, so a rider's
// "on the way" appears here without a reload). A click opens the job in
// the side drawer; "Open job" goes to /partner/jobs/:id.
// The service list only has the business's own services.
export default function JobsPage() {
  const { business } = usePartner()
  const services = business.services ?? []

  return (
    <RequestList
      role="PARTNER"
      fetch={partnersApi.requests}
      title="Jobs"
      subtitle="Every job your riders and mechanics accepted. Click one for the details."
      chips={JOB_CHIPS}
      people={['customer', 'provider']}
      noun="jobs"
      extraFilters={
        services.length > 1
          ? [
              {
                name: 'service',
                label: 'Service',
                allLabel: 'All services',
                options: services.map((service) => ({ value: service.code, label: service.name })),
              },
            ]
          : []
      }
      searchPlaceholder="Search service, address, plate, name or #id"
      emptyState={
        <EmptyState
          icon="bi-clipboard"
          title="No jobs yet"
          message="When one of your providers accepts a job, it shows up here."
          action={
            <Link to="/partner/providers" className="btn btn-primary">
              See my providers
            </Link>
          }
        />
      }
    />
  )
}
