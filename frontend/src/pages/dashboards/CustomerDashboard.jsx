// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { walletApi } from '../../api/paymentsApi'
import { SOCKET_EVENTS } from '../../api/socket'
import { contactsApi } from '../../api/usersApi'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { Reveal } from '../../components/Reveal/Reveal'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { SosButton } from '../../components/SosButton/SosButton'
import { StatCard } from '../../components/StatCard/StatCard'
import { StatusBadge } from '../../components/StatusBadge/StatusBadge'
import { VideoBackground } from '../../components/VideoBackground/VideoBackground'
import { WeatherAlerts } from '../../components/WeatherAlerts/WeatherAlerts'
import { STATUS_INFO } from '../../config/requestStatus'
import { VIDEOS } from '../../config/videos'
import { Icon3D } from '../../components/Icon3D/Icon3D'
import { SERVICE_STYLE, serviceStyle } from '../../config/services'
import { selectCurrentUser } from '../../features/auth/authSlice'
import {
  bookingStatusReceived,
  fetchActiveBooking,
  fetchMyBookings,
  selectActiveBooking,
  selectBookings,
} from '../../features/bookings/bookingsSlice'
import { fetchMyVehicles, selectVehicles } from '../../features/vehicles/vehiclesSlice'
import { useGeolocation } from '../../hooks/useGeolocation'
import { useSocketEvent } from '../../hooks/useSocket'
import { formatDateTime, formatPKR, shortId } from '../../utils/format'
import { CITY_CENTRES, MAX_CONTACTS, isInServiceArea } from '../../utils/validators'
import styles from './Dashboard.module.scss'

const QUICK_SERVICES = [
  { code: 'FUEL', label: 'Fuel' },
  { code: 'TYRE', label: 'Tyre' },
  { code: 'BATTERY', label: 'Battery' },
  { code: 'MECHANIC', label: 'Mechanic' },
  { code: 'TOWING', label: 'Towing' },
]

// Customer home (Day 8): everything the customer needs at a glance.
// - quick "Book help" buttons open the wizard with the service chosen
// - Day 12: "Warning light" opens the dashboard-photo detector
// - the active request card follows Socket.io "request:status" events
// - weather alerts for the city centre, or the exact GPS point once allowed
// - recent requests, wallet balance, SOS contacts and the big SOS button
// UI animations: quick buttons and KPI cards lift on hover (hm-card-hover),
// the KPI cards and the panels fade up one after another (<Reveal stagger>)
export default function CustomerDashboard() {
  const dispatch = useDispatch()
  const user = useSelector(selectCurrentUser)
  const vehicles = useSelector(selectVehicles)
  const bookings = useSelector(selectBookings)
  const active = useSelector(selectActiveBooking)
  const [wallet, setWallet] = useState({ status: 'loading', balance: null })
  const [contacts, setContacts] = useState({ status: 'loading', count: null })

  // Load everything once when the page opens
  useEffect(() => {
    dispatch(fetchMyVehicles())
    dispatch(fetchActiveBooking())
    const recent = dispatch(fetchMyBookings({ page: 1, limit: 5 }))
    const controller = new AbortController()
    walletApi
      .mine({ page: 1, limit: 1 }, controller.signal)
      .then((data) => setWallet({ status: 'done', balance: Number(data.balance) }))
      .catch(() => !controller.signal.aborted && setWallet({ status: 'error', balance: null }))
    contactsApi
      .list(controller.signal)
      .then((list) => setContacts({ status: 'done', count: list.length }))
      .catch(() => !controller.signal.aborted && setContacts({ status: 'error', count: null }))
    return () => {
      controller.abort()
      recent.abort()
    }
  }, [dispatch])

  // Live: a status change of any of my requests updates the cards
  useSocketEvent(SOCKET_EVENTS.REQUEST_STATUS, (event) => {
    dispatch(bookingStatusReceived(event))
    dispatch(fetchActiveBooking()) // provider name, ETA... come with the full view
  })

  // ---------- Weather point ----------
  // City centre first (no permission prompt on page load); the exact GPS
  // point if the browser already allowed it, or after the button is clicked.
  const { position, loading: locating, error: geoError, locate } = useGeolocation()
  useEffect(() => {
    navigator.permissions
      ?.query({ name: 'geolocation' })
      .then((permission) => permission.state === 'granted' && locate())
      .catch(() => {}) // old browsers: keep the city centre
  }, [locate])

  const city = CITY_CENTRES[user?.city] ? user.city : 'Islamabad'
  const useGps = position && isInServiceArea(position.lat, position.lng)
  const weatherPoint = useGps ? position : CITY_CENTRES[city]

  const vehiclesLoading = vehicles.status === 'idle' || vehicles.status === 'loading'
  const bookingsLoading = bookings.status === 'idle' || bookings.status === 'loading'

  return (
    <div className={styles.page}>
      <section className={styles.banner} aria-label="Book a service">
        {/* Video backgrounds: a car driving down a curving road */}
        <VideoBackground video={VIDEOS.customer} className={styles.bannerVideo} />
        <div className={styles.bannerText}>
          <h2>Need help on the road?</h2>
          <p>Pick a service, say it in Urdu or English, or scan a warning light. In danger? Press SOS.</p>
        </div>
        <nav className={styles.bannerActions} aria-label="Book help">
          {QUICK_SERVICES.map((service) => (
            <Link
              key={service.code}
              to={`/customer/book?service=${service.code}`}
              className={`hm-card-hover ${styles.quick}`}
            >
              <Icon3D name={SERVICE_STYLE[service.code].icon3d} size={28} float={false} />
              {service.label}
            </Link>
          ))}
          <Link to="/customer/book?voice=1" className={`hm-card-hover ${styles.quick} ${styles.quickVoice}`}>
            <Icon3D name="microphone" size={28} float={false} />
            By voice
          </Link>
          {/* Day 12: photo of the dashboard -> what the warning light means */}
          <Link to="/customer/warning-lights" className={`hm-card-hover ${styles.quick} ${styles.quickVoice}`}>
            <Icon3D name="traffic-light" size={28} float={false} />
            Warning light
          </Link>
        </nav>
      </section>

      {active && <ActiveRequestCard request={active} />}

      <Reveal className="row g-3" stagger>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="card"
            label="Wallet"
            tone="success"
            value={wallet.balance === null ? '—' : formatPKR(wallet.balance)}
            hint={wallet.status === 'error' ? 'Could not load the balance' : 'Refunds and top-ups'}
            loading={wallet.status === 'loading'}
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="notepad"
            label="Requests"
            tone="accent"
            value={bookings.meta.total}
            hint={bookings.error ?? 'All your service requests'}
            loading={bookingsLoading}
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="car"
            label="My vehicles"
            value={vehicles.items.length}
            hint={vehicles.error ?? 'Cars and bikes on your account'}
            loading={vehiclesLoading}
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="phone"
            label="SOS contacts"
            tone="danger"
            value={contacts.count === null ? '—' : `${contacts.count}/${MAX_CONTACTS}`}
            hint={contacts.count === 0 ? 'Add someone who gets your SOS' : 'People who get your SOS'}
            loading={contacts.status === 'loading'}
          />
        </div>
      </Reveal>

      <Reveal className="row g-3" stagger>
        <div className={`col-lg-8 ${styles.stack}`}>
          <div className={`card ${styles.panel}`}>
            <div className={styles.panelHeader}>
              <h2>
                <i className="bi bi-cloud-sun me-2 text-primary" aria-hidden="true" />
                Road weather
              </h2>
              {!useGps && (
                <button type="button" className="btn btn-sm btn-outline-primary" onClick={locate} disabled={locating}>
                  <i className="bi bi-crosshair me-1" aria-hidden="true" />
                  {locating ? 'Locating…' : 'Use my location'}
                </button>
              )}
            </div>
            <div className={styles.panelBody}>
              {geoError && <p className="small text-muted-hm mb-2">{geoError}</p>}
              {position && !useGps && (
                <p className="small text-muted-hm mb-2">You are outside Islamabad and Rawalpindi, so we show {city}.</p>
              )}
              <WeatherAlerts point={weatherPoint} placeLabel={useGps ? 'your location' : `${city} (city centre)`} />
            </div>
          </div>

          <div className={`card ${styles.panel}`}>
            <div className={styles.panelHeader}>
              <h2>Recent requests</h2>
              <Link to="/customer/requests" className="small">
                See all
              </Link>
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
                  action={
                    <Link to="/customer/book" className="btn btn-primary btn-sm">
                      Book help
                    </Link>
                  }
                />
              ) : (
                <ul className={styles.list}>
                  {bookings.items.map((request) => (
                    <li key={request.id} className="hm-card-hover hm-card-row">
                      <span className="icon-tile">
                        <i className={`bi ${serviceStyle(request.service.code).icon}`} aria-hidden="true" />
                      </span>
                      <div className={styles.rowMain}>
                        <Link to={`/customer/requests/${request.id}`} className={`${styles.rowTitle} stretched-link`}>
                          {request.service.name} <span className="text-muted-hm small">{shortId(request.id)}</span>
                        </Link>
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

        <div className={`col-lg-4 ${styles.stack}`}>
          <div className={`card ${styles.panel} ${styles.sosPanel}`}>
            <div className={styles.panelBody}>
              {/* Centred, with room for the pulsing ring around the button */}
              <div className="text-center py-3">
                <SosButton requestId={active?.id} fallbackLocation={weatherPoint} />
              </div>
              <p className="small text-muted-hm text-center mt-2 mb-0">
                In danger? SOS alerts the Hamraah team, shares your location and gives you ready messages for your
                emergency contacts. <Link to="/customer/contacts">Manage contacts</Link>
              </p>
            </div>
          </div>

          <div className={`card ${styles.panel}`}>
            <div className={styles.panelHeader}>
              <h2>My vehicles</h2>
              <Link to="/customer/vehicles" className="small">
                Manage
              </Link>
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
                  action={
                    <Link to="/customer/vehicles" className="btn btn-outline-primary btn-sm">
                      Add a vehicle
                    </Link>
                  }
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
      </Reveal>
    </div>
  )
}

// The unfinished request: status, provider and ETA, one click from its page
function ActiveRequestCard({ request }) {
  const info = STATUS_INFO[request.status] ?? STATUS_INFO.REQUESTED
  const showEta = ['ACCEPTED', 'ON_THE_WAY'].includes(request.status) && request.etaMinutes !== null
  return (
    <section className={`card hm-card-hover ${styles.activeCard}`} aria-label="Your active request" aria-live="polite">
      <span className={`hm-card-icon ${styles.activeIcon}`}>
        <i className={`bi ${info.icon}`} aria-hidden="true" />
      </span>
      <div className={styles.rowMain}>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <strong>{request.service.name}</strong>
          <StatusBadge status={request.status} />
        </div>
        <div className={styles.rowSub}>
          {request.provider
            ? `${request.provider.name} · ${request.provider.phone}`
            : (request.dispatch?.message ?? info.text)}
        </div>
      </div>
      {showEta && (
        <div className={styles.activeEta}>
          <strong>{request.etaMinutes} min</strong>
          <span>ETA</span>
        </div>
      )}
      <Link to={`/customer/requests/${request.id}`} className="btn btn-primary">
        Open <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
      </Link>
    </section>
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
