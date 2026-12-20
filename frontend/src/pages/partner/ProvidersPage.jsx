// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../api/errors'
import { partnersApi } from '../../api/partnersApi'
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Stars } from '../../components/RatingInput/RatingInput'
import { Reveal } from '../../components/Reveal/Reveal'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { serviceStyle } from '../../config/services'
import { usePartner } from '../../hooks/usePartner'
import { useToast } from '../../hooks/useToast'
import { formatDateTime, initials } from '../../utils/format'
import { PROVIDER_VEHICLE_TYPES } from '../../utils/validators'
import shared from '../customer/Customer.module.scss'
import styles from './Partner.module.scss'
import { PartnerBadge } from './PartnerStatus'

// The filter pills (?show= in the URL, so a reload keeps the filter)
const FILTERS = [
  { value: '', label: 'All', test: () => true },
  { value: 'online', label: 'Online', test: (p) => p.verificationStatus === 'APPROVED' && p.isOnline },
  { value: 'offline', label: 'Offline', test: (p) => p.verificationStatus === 'APPROVED' && !p.isOnline },
  { value: 'pending', label: 'Pending', test: (p) => p.verificationStatus === 'PENDING' },
]

const vehicleLabel = (value) => PROVIDER_VEHICLE_TYPES.find((type) => type.value === value)?.label ?? '—'

// Day 11: /partner/providers, the riders / mechanics who chose this
// business when they registered. GET /api/partners/me/providers
// (no CNIC or documents here: only the admin sees those).
// "Remove" = PATCH /api/partners/me/providers/:id/remove: they stop working
// for the business and go offline; their old jobs stay in the history.
// UI animations: the cards lift on hover / tap, a gradient border runs
// around them and their icon bounces (hm-card-hover, _motion.scss).
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export default function ProvidersPage() {
  const toast = useToast()
  const { business } = usePartner()
  const [params, setParams] = useSearchParams()
  const filter = FILTERS.find((option) => option.value === (params.get('show') ?? '')) ?? FILTERS[0]

  const [reload, setReload] = useState(0)
  // Saved WITH the key it belongs to (no setState at the start of the effect)
  const [list, setList] = useState({ key: null, items: [], error: null })
  useEffect(() => {
    const controller = new AbortController()
    partnersApi
      .providers(controller.signal)
      .then((items) => setList({ key: reload, items, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) setList({ key: reload, items: [], error: getErrorMessage(error) })
      })
    return () => controller.abort()
  }, [reload])

  const [removing, setRemoving] = useState(null) // the provider in the confirm dialog
  const [busy, setBusy] = useState(false)

  const confirmRemove = async () => {
    setBusy(true)
    try {
      const result = await partnersApi.removeProvider(removing.id)
      setList((current) => ({ ...current, items: current.items.filter((p) => p.id !== result.providerId) }))
      toast.success(result.message, 'Provider removed')
      setRemoving(null)
    } catch (error) {
      toast.error(getErrorMessage(error), 'Could not remove the provider')
    } finally {
      setBusy(false)
    }
  }

  const loading = list.key !== reload
  const shown = list.items.filter(filter.test)
  const countOf = (option) => list.items.filter(option.test).length
  const deliversFuel = removing?.services?.some((service) => service.code === 'FUEL')

  return (
    <div className={shared.page}>
      <PageHeader
        title="My providers"
        subtitle={`Riders and mechanics working for ${business.businessName}.`}
        actions={
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={() => setReload((value) => value + 1)}
            disabled={loading}
            aria-busy={loading}
          >
            {/* Logo + sidebar animations: the arrow turns while the list loads */}
            <i className={`bi bi-arrow-clockwise me-1 ${loading ? 'hm-spin' : ''}`} aria-hidden="true" /> Refresh
          </button>
        }
      />

      <div className={shared.pills} role="group" aria-label="Filter providers">
        {FILTERS.map((option) => (
          <button
            key={option.value || 'all'}
            type="button"
            className={`${shared.pill} ${filter.value === option.value ? shared.pillActive : ''}`}
            aria-pressed={filter.value === option.value}
            onClick={() => setParams(option.value ? { show: option.value } : {}, { replace: true })}
          >
            {option.label}
            {!loading && !list.error && ` (${countOf(option)})`}
          </button>
        ))}
      </div>

      <Reveal className="row g-3" stagger>
        <div className="col-xl-9">
          <section className="card overflow-hidden" aria-busy={loading} aria-live="polite">
            {!loading && list.error ? (
              <EmptyState
                tone="danger"
                icon="bi-wifi-off"
                title="Could not load your providers"
                message={list.error}
                action={
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    onClick={() => setReload((value) => value + 1)}
                  >
                    Try again
                  </button>
                }
              />
            ) : loading && list.items.length === 0 ? (
              <div className="p-3 d-flex flex-column gap-3">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="d-flex align-items-center gap-3">
                    <Skeleton width={40} height={40} radius="50%" />
                    <div className="flex-grow-1">
                      <Skeleton width="35%" height={14} className="mb-2" />
                      <Skeleton width="60%" height={12} />
                    </div>
                  </div>
                ))}
              </div>
            ) : shown.length === 0 ? (
              list.items.length === 0 ? (
                <EmptyState
                  icon="bi-people"
                  title="No providers yet"
                  message="Riders and mechanics join your team when they register on Hamraah. See how on the right."
                />
              ) : (
                <EmptyState
                  icon="bi-funnel"
                  title={`No ${filter.label.toLowerCase()} providers`}
                  message="Try another filter."
                  action={
                    <button
                      type="button"
                      className="btn btn-outline-primary"
                      onClick={() => setParams({}, { replace: true })}
                    >
                      Show all
                    </button>
                  }
                />
              )
            ) : (
              <div style={{ opacity: loading ? 0.6 : 1, transition: 'opacity 0.2s' }}>
                {/* Phones: one card per provider */}
                <ul className={`${styles.cardList} p-3 d-md-none`}>
                  {shown.map((provider) => (
                    <li key={provider.id} className={`hm-card-hover ${styles.providerCard}`}>
                      <div className={styles.providerHead}>
                        <span className={styles.avatar} aria-hidden="true">
                          {initials(provider.user.name)}
                        </span>
                        <div className="flex-grow-1 min-w-0">
                          <strong className="d-block text-truncate">{provider.user.name}</strong>
                          <Presence provider={provider} />
                        </div>
                        <PartnerBadge status={provider.verificationStatus} />
                      </div>
                      <dl className={shared.facts}>
                        <div>
                          <dt>Rating</dt>
                          <dd>
                            <Rating provider={provider} />
                          </dd>
                        </div>
                        <div>
                          <dt>Vehicle</dt>
                          <dd>{vehicleLabel(provider.vehicleType)}</dd>
                        </div>
                        <div>
                          <dt>Services</dt>
                          <dd>
                            <ServiceChips services={provider.services} />
                          </dd>
                        </div>
                      </dl>
                      <div className="d-flex flex-wrap gap-2 mt-2">
                        <a className="btn btn-sm btn-outline-primary" href={`tel:${provider.user.phone}`}>
                          <i className="bi bi-telephone-fill me-1" aria-hidden="true" /> {provider.user.phone}
                        </a>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger ms-auto"
                          onClick={() => setRemoving(provider)}
                        >
                          <i className="bi bi-person-dash me-1" aria-hidden="true" /> Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                {/* Tablets and computers: a table */}
                <div className="table-responsive d-none d-md-block">
                  <table className="table table-hover align-middle mb-0">
                    <thead>
                      <tr>
                        <th scope="col">Provider</th>
                        <th scope="col">Status</th>
                        <th scope="col">Rating</th>
                        <th scope="col">Services</th>
                        <th scope="col">Vehicle</th>
                        <th scope="col" className="text-end">
                          <span className="visually-hidden">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((provider) => (
                        <tr key={provider.id}>
                          <td>
                            <div className="d-flex align-items-center gap-2">
                              <span className={styles.avatar} aria-hidden="true">
                                {initials(provider.user.name)}
                              </span>
                              <div className="min-w-0">
                                <strong className="d-block">{provider.user.name}</strong>
                                <a className="small" href={`tel:${provider.user.phone}`}>
                                  <i className="bi bi-telephone me-1" aria-hidden="true" />
                                  {provider.user.phone}
                                </a>
                              </div>
                            </div>
                          </td>
                          <td>
                            <PartnerBadge status={provider.verificationStatus} />
                            <div className="mt-1">
                              <Presence provider={provider} />
                            </div>
                          </td>
                          <td>
                            <Rating provider={provider} />
                          </td>
                          <td>
                            <ServiceChips services={provider.services} />
                          </td>
                          <td className="small">
                            {vehicleLabel(provider.vehicleType)}
                            <span className="d-block text-muted-hm">Joined {formatDateTime(provider.createdAt)}</span>
                          </td>
                          <td className="text-end">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => setRemoving(provider)}
                              aria-label={`Remove ${provider.user.name}`}
                            >
                              <i className="bi bi-person-dash" aria-hidden="true" />
                              <span className="d-none d-lg-inline ms-1">Remove</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>

        <div className="col-xl-3">
          <HowToJoin isPump={business.type === 'PETROL_PUMP'} businessName={business.businessName} />
        </div>
      </Reveal>

      <ConfirmModal
        show={Boolean(removing)}
        title={removing ? `Remove ${removing.user.name}?` : ''}
        message={
          removing
            ? `${removing.user.name} will stop working for ${business.businessName} and is taken offline. Their past jobs and earnings stay in your history.`
            : ''
        }
        confirmLabel="Remove provider"
        variant="danger"
        icon="bi-person-dash-fill"
        loading={busy}
        onConfirm={confirmRemove}
        onCancel={() => setRemoving(null)}
      >
        {deliversFuel && (
          <div className="alert alert-warning small mb-0" role="note">
            <i className="bi bi-fuel-pump me-1" aria-hidden="true" />
            Fuel riders need a petrol pump: they cannot take fuel jobs again until they join another pump.
          </div>
        )}
      </ConfirmModal>
    </div>
  )
}

// "Online" / "Offline" with a dot (the word is there too, not only the colour)
function Presence({ provider }) {
  if (provider.verificationStatus !== 'APPROVED') {
    return <span className="small text-muted-hm">Not approved yet</span>
  }
  return (
    <span className="small d-inline-flex align-items-center gap-1">
      <span className={`${styles.dot} ${provider.isOnline ? styles.dotOnline : ''}`} aria-hidden="true" />
      {provider.isOnline ? 'Online' : 'Offline'}
    </span>
  )
}

function Rating({ provider }) {
  if (!provider.ratingCount) return <span className="small text-muted-hm">No reviews yet</span>
  return <Stars value={provider.ratingAvg} count={provider.ratingCount} />
}

function ServiceChips({ services = [] }) {
  if (services.length === 0) return <span className="small text-muted-hm">—</span>
  return (
    <span className={styles.chips}>
      {services.map((service) => (
        <span key={service.code} className={styles.chip}>
          <i
            className={`bi ${serviceStyle(service.code).icon}`}
            style={{ color: serviceStyle(service.code).color }}
            aria-hidden="true"
          />
          {service.name}
        </span>
      ))}
    </span>
  )
}

// There is no "invite" route in the backend: a provider links themselves
// to a business when they REGISTER (the partner list on the sign-up form)
function HowToJoin({ isPump, businessName }) {
  return (
    <section className={`card ${shared.section}`} aria-labelledby="join-title">
      <div className={shared.sectionHeader}>
        <h3 id="join-title">
          <i className="bi bi-person-plus me-2 text-primary" aria-hidden="true" />
          How riders join you
        </h3>
      </div>
      <div className={shared.sectionBody}>
        <ol className={styles.joinSteps}>
          <li>
            They sign up as a provider at <strong>{window.location.origin}/register</strong>.
          </li>
          <li>
            On the form they pick <strong>{businessName}</strong> in the partner list.
          </li>
          {isPump ? (
            <li>Fuel riders must pick an approved petrol pump, so only pumps like yours get fuel riders.</li>
          ) : (
            <li>Mechanics, tyre and battery helpers and tow drivers can pick your workshop.</li>
          )}
          <li>A Hamraah admin checks their CNIC and licence; then they show here as Approved and can go online.</li>
        </ol>
      </div>
    </section>
  )
}
