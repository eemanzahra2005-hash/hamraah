// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { StatCard } from '../../components/StatCard/StatCard'
import { StatusBadge } from '../../components/StatusBadge/StatusBadge'
import { SERVICE_STYLE } from '../../config/services'
import { fetchMyBookings, selectBookings } from '../../features/bookings/bookingsSlice'
import { fetchMyVehicles, selectVehicles } from '../../features/vehicles/vehiclesSlice'
import { formatDateTime, formatPKR } from '../../utils/format'
import styles from './Dashboard.module.scss'

const QUICK_SERVICES = [
  { code: 'FUEL', label: 'Fuel' },
  { code: 'TYRE', label: 'Tyre' },
  { code: 'BATTERY', label: 'Battery' },
  { code: 'MECHANIC', label: 'Mechanic' },
  { code: 'TOWING', label: 'Towing' },
]

// Customer home. The vehicle and request counts are LIVE (Redux thunks
// -> GET /vehicles/my and GET /requests/my); wallet and contacts are
// placeholders until their screens are built.
export default function CustomerDashboard() {
  const dispatch = useDispatch()
  const vehicles = useSelector(selectVehicles)
  const bookings = useSelector(selectBookings)

  // Load both lists when the page opens
  useEffect(() => {
    dispatch(fetchMyVehicles())
    dispatch(fetchMyBookings({ page: 1, limit: 5 }))
  }, [dispatch])

  const vehiclesLoading = vehicles.status === 'idle' || vehicles.status === 'loading'
  const bookingsLoading = bookings.status === 'idle' || bookings.status === 'loading'

  return (
    <div className={styles.page}>
      <section className={styles.banner} aria-label="Book a service">
        <div className={styles.bannerText}>
          <h2>Need help on the road?</h2>
          <p>Booking with a live quote opens in the next update. In an emergency, call 1122 now.</p>
        </div>
        <div className={styles.bannerActions}>
          {QUICK_SERVICES.map((service) => (
            <button
              key={service.code}
              type="button"
              className={styles.quick}
              disabled
              title="Booking opens in the next update"
            >
              <i className={`bi ${SERVICE_STYLE[service.code].icon}`} aria-hidden="true" />
              {service.label}
            </button>
          ))}
        </div>
      </section>

      <div className="row g-3">
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="bi-car-front-fill"
            label="My vehicles"
            value={vehicles.items.length}
            hint={vehicles.error ?? 'Cars and bikes on your account'}
            loading={vehiclesLoading}
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="bi-clock-history"
            label="Requests"
            tone="accent"
            value={bookings.meta.total}
            hint={bookings.error ?? 'All your service requests'}
            loading={bookingsLoading}
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard icon="bi-wallet2" label="Wallet" tone="success" value="—" hint="Top-up screen coming next" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="bi-telephone-fill"
            label="SOS contacts"
            tone="danger"
            value="—"
            hint="Up to 3 people get your SOS"
          />
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-7">
          <div className={`card ${styles.panel}`}>
            <div className={styles.panelHeader}>
              <h2>Recent requests</h2>
              <span className="text-muted-hm small">Latest 5</span>
            </div>
            <div className={styles.panelBody} aria-busy={bookingsLoading}>
              {bookingsLoading ? (
                <RowSkeletons />
              ) : bookings.items.length === 0 ? (
                <EmptyState
                  compact
                  icon="bi-signpost-2"
                  title="No requests yet"
                  message="When you book fuel, a mechanic or a tow, it will appear here with its live status."
                />
              ) : (
                <ul className={styles.list}>
                  {bookings.items.map((request) => (
                    <li key={request.id}>
                      <span className="icon-tile">
                        <i
                          className={`bi ${SERVICE_STYLE[request.service.code]?.icon ?? 'bi-tools'}`}
                          aria-hidden="true"
                        />
                      </span>
                      <div className={styles.rowMain}>
                        <div className={styles.rowTitle}>{request.service.name}</div>
                        <div className={styles.rowSub}>
                          {formatDateTime(request.createdAt)} · {request.vehicle.make} {request.vehicle.model}
                        </div>
                      </div>
                      <div className="text-end">
                        <StatusBadge status={request.status} />
                        <div className={styles.rowSub}>{formatPKR(request.finalPrice ?? request.priceEstimate)}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-5">
          <div className={`card ${styles.panel}`}>
            <div className={styles.panelHeader}>
              <h2>My vehicles</h2>
            </div>
            <div className={styles.panelBody} aria-busy={vehiclesLoading}>
              {vehiclesLoading ? (
                <RowSkeletons count={2} />
              ) : vehicles.items.length === 0 ? (
                <EmptyState
                  compact
                  icon="bi-car-front"
                  title="No vehicles yet"
                  message="Add your car or bike so the provider brings the right fuel and tyre size."
                />
              ) : (
                <ul className={styles.list}>
                  {vehicles.items.map((vehicle) => (
                    <li key={vehicle.id}>
                      <span className="icon-tile">
                        <i
                          className={`bi ${vehicle.spec?.type === 'BIKE' ? 'bi-bicycle' : 'bi-car-front-fill'}`}
                          aria-hidden="true"
                        />
                      </span>
                      <div className={styles.rowMain}>
                        <div className={styles.rowTitle}>
                          {vehicle.spec?.make} {vehicle.spec?.model}
                        </div>
                        <div className={styles.rowSub}>
                          {vehicle.year} · {vehicle.colour}
                        </div>
                      </div>
                      <span className={styles.plate}>{vehicle.plateNumber}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// Placeholder rows while a list loads
function RowSkeletons({ count = 3 }) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} className="d-flex align-items-center gap-3 py-2">
      <Skeleton width={44} height={44} radius={10} />
      <div className="flex-grow-1">
        <Skeleton width="55%" height={14} className="mb-2" />
        <Skeleton width="80%" height={12} />
      </div>
    </div>
  ))
}
