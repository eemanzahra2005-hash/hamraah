// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Link } from 'react-router-dom'
import { requestsApi } from '../../api/requestsApi'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { RequestList } from '../../components/RequestList/RequestList'
import { REQUEST_CHIPS } from '../../config/listFilters'

// /customer/requests: the customer's history.
// UI round "professional tables": the shared RequestList (components/
// RequestList): status chips with counts, date presets, sortable table
// (cards on a phone), and a click opens the request in a side drawer
// (?id=) instead of leaving the list. The full live-tracking page is one
// click away in the drawer ("Track live").
// GET /api/requests/my?status=&from=&to=&search=&sort=&order=&page=&limit=
// (from/to and sort are new in this round). The Redux bookings slice still
// feeds the dashboard's "recent requests"; this page reads the API itself,
// because its rows, counts and filters belong to the page and the URL.
export default function RequestsPage() {
  return (
    <RequestList
      role="CUSTOMER"
      fetch={requestsApi.mine}
      title="My requests"
      subtitle="Every request you made. Click one for its timeline, map and invoice."
      actions={
        <Link to="/customer/book" className="btn btn-primary">
          <i className="bi bi-lightning-charge-fill me-1" aria-hidden="true" /> Book help
        </Link>
      }
      chips={REQUEST_CHIPS}
      people={['provider']}
      searchPlaceholder="Search service, address, plate or #id"
      emptyState={
        <EmptyState
          icon="bi-signpost-2"
          title="No requests yet"
          message="When you book fuel, a mechanic or a tow, it shows up here with its live status."
          action={
            <Link to="/customer/book" className="btn btn-primary">
              Book your first service
            </Link>
          }
        />
      }
    />
  )
}
