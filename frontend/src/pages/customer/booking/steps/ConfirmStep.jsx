// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { PriceBreakdown } from '../../../../components/PriceBreakdown/PriceBreakdown'
import { describeDetails, paymentMethodLabel } from '../../../../config/booking'
import { buildDetails, STEP } from '../bookingReducer'
import styles from '../Booking.module.scss'

// Step 7: everything on one screen before "Book now". Each box has an Edit
// link back to its step. The price shown is the quote of the chosen
// provider; the backend fixes the final price at the moment of booking.
export function ConfirmStep({ state, dispatch, vehicle, service, provider, error }) {
  const edit = (step) => () => dispatch({ type: 'GO_TO', step })
  const details = buildDetails(state.serviceCode, state.details, vehicle)

  const items = [
    {
      label: 'Vehicle',
      value: `${vehicle?.spec.make} ${vehicle?.spec.model} · ${vehicle?.plateNumber}`,
      step: STEP.vehicle,
    },
    { label: 'Service', value: service?.name, step: STEP.service },
    { label: 'Details', value: describeDetails(state.serviceCode, details), step: STEP.details },
    { label: 'Where you are', value: state.address.trim(), step: STEP.location },
    {
      label: 'Provider',
      value: provider ? `${provider.name} · about ${provider.etaMinutes} min away` : 'The nearest free provider',
      step: STEP.providers,
    },
    { label: 'Payment', value: paymentMethodLabel(state.paymentMethod), step: STEP.payment },
  ]

  return (
    <>
      <div className={styles.reviewGrid}>
        {items.map((item) => (
          <div key={item.label} className={styles.reviewItem}>
            <span>{item.label}</span>
            <strong dir="auto">{item.value}</strong>
            <button type="button" onClick={edit(item.step)} aria-label={`Edit ${item.label.toLowerCase()}`}>
              Edit
            </button>
          </div>
        ))}
      </div>

      {provider && (
        <section aria-label="Price">
          <h4 className="h6 mb-2">Price</h4>
          <PriceBreakdown
            breakdown={provider.price.breakdown}
            total={provider.price.total}
            note="The price is fixed when you book. If another provider takes the job, you still pay this price."
          />
        </section>
      )}

      <div className="alert alert-secondary small mb-0">
        <i className="bi bi-shield-lock me-1" aria-hidden="true" />
        After booking you get a 4-digit <strong>OTP</strong>. Tell it to the provider only when they reach you, so you
        know it is the right person.
      </div>

      {error && (
        <div className="alert alert-danger mb-0" role="alert">
          {error}
        </div>
      )}
    </>
  )
}
