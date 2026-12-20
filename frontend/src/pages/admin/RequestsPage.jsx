// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { adminApi } from '../../api/adminApi'
import { getErrorMessage } from '../../api/errors'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { RequestList } from '../../components/RequestList/RequestList'
import { REQUEST_CHIPS } from '../../config/listFilters'
import { useKeyedFetch } from '../../hooks/useKeyedFetch'
import { useToast } from '../../hooks/useToast'
import { csvFileName, downloadCsv, fetchAllPages, toCsv } from '../../utils/csv'

// The columns of the CSV file (client-side export of the CURRENT filter)
const CSV_COLUMNS = [
  { label: 'Request id', value: (row) => row.id },
  { label: 'Created', value: (row) => row.createdAt },
  { label: 'Status', value: (row) => row.status },
  { label: 'Service', value: (row) => row.service.name },
  { label: 'Customer', value: (row) => row.customer?.name },
  { label: 'Provider', value: (row) => row.provider?.name },
  { label: 'Business', value: (row) => row.partner?.businessName },
  { label: 'Vehicle', value: (row) => `${row.vehicle.make} ${row.vehicle.model}` },
  { label: 'Plate', value: (row) => row.vehicle.plateNumber },
  { label: 'Address', value: (row) => row.address },
  { label: 'City', value: (row) => row.city },
  { label: 'Estimate (PKR)', value: (row) => row.priceEstimate },
  { label: 'Final price (PKR)', value: (row) => row.finalPrice },
  { label: 'Cancellation fee (PKR)', value: (row) => row.cancellationFee },
  { label: 'Fuel receipt', value: (row) => row.receiptStatus },
  { label: 'Completed', value: (row) => row.completedAt },
  { label: 'Cancelled', value: (row) => row.cancelledAt },
]

// Day 11: /admin/requests. Every request on Hamraah.
// GET /api/admin/requests?status=&service=&from=&to=&search=&sort=&order=&page=&limit=
// UI round "professional tables": the shared RequestList (chips with live
// counts, date presets, sortable sticky table, live rows, side drawer with
// map, timeline and the Cancel button). The full page with the offers is
// still /admin/requests/:id ("Open full page" in the drawer).
// The search also finds a customer's or provider's name and a short id
// ("#1A2B3C4D", as printed on invoices).
export default function RequestsPage() {
  const services = useKeyedFetch('services', (signal) => adminApi.serviceTypes(signal))

  return (
    <RequestList
      role="ADMIN"
      fetch={adminApi.requests}
      title="Requests"
      subtitle="Every booking on Hamraah, live. Click one for its timeline, map and actions."
      actions={(list) => <ExportButton query={list.query} total={list.meta?.total ?? 0} />}
      chips={REQUEST_CHIPS}
      people={['customer', 'provider']}
      extraFilters={[
        {
          name: 'service',
          label: 'Service',
          allLabel: 'All services',
          options: (services.data ?? []).map((type) => ({ value: type.code, label: type.name })),
        },
      ]}
      searchPlaceholder="Search service, address, plate, name or #id"
      emptyState={
        <EmptyState
          icon="bi-inbox"
          title="No requests yet"
          message="Bookings appear here, live, as customers make them."
        />
      }
    />
  )
}

// Every row of the current filter (all pages, 100 at a time) as a CSV file
function ExportButton({ query, total }) {
  const toast = useToast()
  const [exporting, setExporting] = useState(false)

  const exportCsv = async () => {
    setExporting(true)
    try {
      const filters = { ...query }
      delete filters.page
      delete filters.limit
      const all = await fetchAllPages((paging) => adminApi.requests({ ...filters, ...paging }))
      downloadCsv(csvFileName('requests'), toCsv(all, CSV_COLUMNS))
      toast.success(`Exported ${all.length} requests.`)
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setExporting(false)
    }
  }

  return (
    <LoadingButton variant="outline-primary" loading={exporting} onClick={exportCsv} disabled={!total}>
      <i className="bi bi-download me-1" aria-hidden="true" /> Export CSV
    </LoadingButton>
  )
}
