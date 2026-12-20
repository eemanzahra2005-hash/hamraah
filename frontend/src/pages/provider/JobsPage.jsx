// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Link } from 'react-router-dom'
import { providerApi } from '../../api/providerApi'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { RequestList } from '../../components/RequestList/RequestList'
import { JOB_CHIPS } from '../../config/listFilters'
import { useProvider } from '../../hooks/useProvider'

// /provider/jobs: every job I accepted.
// GET /api/providers/me/jobs?status=&service=&from=&to=&search=&sort=&order=&page=&limit=
// UI round "professional tables": the shared RequestList. A click opens the
// job in the side drawer (customer, call button, map, directions,
// timeline); "Open job" goes to the full job screen (/provider/jobs/:id).
// The service filter only appears when I offer more than one service.
export default function JobsPage() {
  const { profile } = useProvider()
  const services = profile?.services ?? []

  return (
    <RequestList
      role="PROVIDER"
      fetch={providerApi.jobs}
      title="My jobs"
      subtitle="Every job you accepted. Click one for the customer, map, timeline and invoice."
      chips={JOB_CHIPS}
      people={['customer']}
      noun="jobs"
      extraFilters={
        services.length > 1
          ? [
              {
                name: 'service',
                label: 'Service',
                allLabel: 'All my services',
                options: services.map((service) => ({ value: service.code, label: service.name })),
              },
            ]
          : []
      }
      searchPlaceholder="Search service, address, plate, customer or #id"
      emptyState={
        <EmptyState
          icon="bi-briefcase"
          title="No jobs yet"
          message="Go online on your dashboard. Accepted offers show up here."
          action={
            <Link to="/provider" className="btn btn-primary">
              Go to my dashboard
            </Link>
          }
        />
      }
    />
  )
}
