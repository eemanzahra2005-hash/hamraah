// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Reveal } from '../../components/Reveal/Reveal'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { FUEL_TYPES } from '../../config/booking'
import { deleteVehicle, fetchMyVehicles, selectVehicles } from '../../features/vehicles/vehiclesSlice'
import { useToast } from '../../hooks/useToast'
import styles from './Customer.module.scss'
import { VehicleFormModal } from './VehicleFormModal'

// /customer/vehicles: the customer's cars and bikes, full CRUD through the
// Redux vehicles slice (GET, POST, PATCH, DELETE /api/vehicles).
// UI animations: the cards lift on hover / tap, a gradient border runs
// around them and their icon bounces (hm-card-hover, _motion.scss).
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export default function VehiclesPage() {
  const dispatch = useDispatch()
  const toast = useToast()
  const { items, status, error } = useSelector(selectVehicles)
  const [editing, setEditing] = useState(null) // null = closed, {} = add, vehicle = edit
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    dispatch(fetchMyVehicles())
  }, [dispatch])

  const closeForm = useCallback(() => setEditing(null), [])
  const closeDelete = useCallback(() => setDeleting(null), [])

  const confirmDelete = async () => {
    setBusy(true)
    try {
      await dispatch(deleteVehicle(deleting.id)).unwrap()
      toast.success(`${deleting.plateNumber} was removed from your account.`, 'Vehicle deleted')
      setDeleting(null)
    } catch (failure) {
      // 409: a service request still uses this vehicle (history must stay)
      toast.error(failure.message, 'Could not delete')
    } finally {
      setBusy(false)
    }
  }

  const loading = status === 'idle' || status === 'loading'

  return (
    <div className={styles.page}>
      <PageHeader
        title="My vehicles"
        subtitle="Providers bring the right fuel, tyre size and tools for the vehicle you choose when booking."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setEditing({})}>
            <i className="bi bi-plus-lg me-1" aria-hidden="true" /> Add vehicle
          </button>
        }
      />

      {status === 'failed' ? (
        <div className="card">
          <EmptyState
            tone="danger"
            icon="bi-wifi-off"
            title="Could not load your vehicles"
            message={error}
            action={
              <button type="button" className="btn btn-outline-primary" onClick={() => dispatch(fetchMyVehicles())}>
                Try again
              </button>
            }
          />
        </div>
      ) : loading ? (
        <Reveal className="row g-3" aria-busy="true" stagger>
          {[1, 2, 3].map((key) => (
            <div key={key} className="col-md-6 col-xl-4">
              <div className="card p-3">
                <div className="d-flex gap-3 align-items-center mb-3">
                  <Skeleton width={44} height={44} radius={10} />
                  <div className="flex-grow-1">
                    <Skeleton width="60%" height={14} className="mb-2" />
                    <Skeleton width="40%" height={12} />
                  </div>
                </div>
                <Skeleton height={60} />
              </div>
            </div>
          ))}
        </Reveal>
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="bi-car-front"
            title="No vehicles yet"
            message="Add your car or bike first: booking needs it to pick the right fuel and tyres."
            action={
              <button type="button" className="btn btn-primary" onClick={() => setEditing({})}>
                Add your first vehicle
              </button>
            }
          />
        </div>
      ) : (
        <Reveal className="row g-3" stagger>
          {items.map((vehicle) => (
            <div key={vehicle.id} className="col-md-6 col-xl-4">
              <article className={`card hm-card-hover ${styles.itemCard}`}>
                <div className={styles.itemTop}>
                  <span className="icon-tile">
                    <i
                      className={`bi ${vehicle.spec.type === 'BIKE' ? 'bi-bicycle' : 'bi-car-front-fill'}`}
                      aria-hidden="true"
                    />
                  </span>
                  <div className="min-w-0">
                    <h3 className={styles.itemTitle}>
                      {vehicle.spec.make} {vehicle.spec.model}
                    </h3>
                    <div className={styles.itemSub}>
                      {vehicle.year} · {vehicle.colour}
                    </div>
                  </div>
                  <span className={styles.plate}>{vehicle.plateNumber}</span>
                </div>
                <dl className={styles.facts}>
                  <div>
                    <dt>Fuel</dt>
                    <dd>{FUEL_TYPES[vehicle.spec.fuelType]}</dd>
                  </div>
                  <div>
                    <dt>Tank</dt>
                    <dd>{Number(vehicle.spec.tankCapacity)} L</dd>
                  </div>
                  <div>
                    <dt>Engine</dt>
                    <dd>{vehicle.spec.engineCc} cc</dd>
                  </div>
                  <div>
                    <dt>Tyres</dt>
                    <dd>{vehicle.spec.tyreSize}</dd>
                  </div>
                </dl>
                <div className={styles.itemActions}>
                  <Link to={`/customer/book?vehicle=${vehicle.id}`} className="btn btn-sm btn-primary">
                    <i className="bi bi-lightning-charge-fill me-1" aria-hidden="true" /> Book help
                  </Link>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary ms-auto"
                    onClick={() => setEditing(vehicle)}
                    aria-label={`Edit ${vehicle.plateNumber}`}
                  >
                    <i className="bi bi-pencil" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    onClick={() => setDeleting(vehicle)}
                    aria-label={`Delete ${vehicle.plateNumber}`}
                  >
                    <i className="bi bi-trash3" aria-hidden="true" />
                  </button>
                </div>
              </article>
            </div>
          ))}
        </Reveal>
      )}

      <VehicleFormModal show={editing !== null} vehicle={editing?.id ? editing : null} onClose={closeForm} />

      <ConfirmModal
        show={Boolean(deleting)}
        title={`Delete ${deleting?.plateNumber ?? ''}?`}
        message="It is removed from your account. A vehicle that was used for a booking cannot be deleted, so its history stays correct."
        confirmLabel="Delete"
        variant="danger"
        icon="bi-trash3"
        loading={busy}
        onConfirm={confirmDelete}
        onCancel={closeDelete}
      />
    </div>
  )
}
