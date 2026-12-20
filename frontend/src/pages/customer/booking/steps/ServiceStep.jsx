// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { EmptyState } from '../../../../components/EmptyState/EmptyState'
import { Reveal } from '../../../../components/Reveal/Reveal'
import { Skeleton } from '../../../../components/Skeleton/Skeleton'
import { Icon3D } from '../../../../components/Icon3D/Icon3D'
import { serviceStyle } from '../../../../config/services'
import { formatPKR } from '../../../../utils/format'
import shared from '../../Customer.module.scss'
import styles from '../Booking.module.scss'

// Step 2: which service. Names, descriptions and fees come live from
// GET /api/service-types (an admin can change a fee without a new frontend).
// UI animations: the cards lift on hover / tap, a gradient border runs
// around them and their icon bounces (hm-card-hover, _motion.scss).
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export function ServiceStep({ state, dispatch, services, onRetry }) {
  if (services.status === 'loading') {
    return (
      <div className={shared.choices} aria-busy="true">
        {[1, 2, 3, 4, 5].map((key) => (
          <Skeleton key={key} height={96} radius={16} />
        ))}
      </div>
    )
  }

  if (services.status === 'failed') {
    return (
      <EmptyState
        compact
        tone="danger"
        icon="bi-wifi-off"
        title="Could not load the services"
        message={services.error}
        action={
          <button type="button" className="btn btn-outline-primary" onClick={onRetry}>
            Try again
          </button>
        }
      />
    )
  }

  return (
    <>
      <fieldset>
        <legend className="visually-hidden">Service</legend>
        <Reveal className={shared.choices} stagger>
          {services.items.map((service) => {
            const look = serviceStyle(service.code)
            return (
              <label key={service.code} className={`hm-card-hover ${shared.choice}`}>
                <input
                  type="radio"
                  name="service"
                  className="visually-hidden"
                  value={service.code}
                  checked={state.serviceCode === service.code}
                  onChange={() => dispatch({ type: 'SET_SERVICE', serviceCode: service.code })}
                />
                <span className={styles.serviceIcon} style={{ '--tone': look.color }}>
                  <Icon3D name={look.icon3d} size={40} />
                </span>
                <span className="min-w-0">
                  <span className={shared.choiceTitle}>{service.name}</span>
                  <span className={shared.choiceHint}>{service.description}</span>
                  <span className={styles.fee}>
                    From {formatPKR(service.baseFee)} + {formatPKR(service.perKmRate)}/km
                  </span>
                </span>
              </label>
            )
          })}
        </Reveal>
      </fieldset>
      {state.errors.serviceCode && <div className="text-danger small">{state.errors.serviceCode}</div>}
    </>
  )
}
