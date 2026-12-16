// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { PAYMENT_METHODS } from '../../../../config/booking'
import { formatPKR } from '../../../../utils/format'
import shared from '../../Customer.module.scss'

// Step 6: how the customer wants to pay.
// The backend has no "pay now" at booking time: for FUEL the fuel is paid
// once a rider accepts (the rider buys it at the pump first), everything
// else after the job is COMPLETED. So this step only remembers the choice;
// the request page pre-selects it when payment is due. Card numbers are
// typed at that moment and never stored (not even in the browser).
export function PaymentStep({ state, dispatch, wallet, total }) {
  const isFuel = state.serviceCode === 'FUEL'
  const balance = Number(wallet?.balance ?? 0)

  return (
    <>
      <div className="alert alert-info small mb-0" role="note">
        <i className="bi bi-info-circle me-1" aria-hidden="true" />
        {isFuel
          ? 'You pay for the fuel once a rider accepts (they buy it at the pump), and the service fee after the job.'
          : 'Nothing is charged now. You pay after the job is completed.'}
      </div>
      <fieldset>
        <legend className="visually-hidden">Payment method</legend>
        <div className={shared.choices}>
          {PAYMENT_METHODS.map((method) => {
            const short = method.value === 'WALLET' && total !== undefined && balance < total
            return (
              <label key={method.value} className={shared.choice}>
                <input
                  type="radio"
                  name="paymentMethod"
                  value={method.value}
                  className="visually-hidden"
                  checked={state.paymentMethod === method.value}
                  onChange={() => dispatch({ type: 'SET_PAYMENT', method: method.value })}
                />
                <i className={`bi ${method.icon} fs-4 text-primary`} aria-hidden="true" />
                <span>
                  <span className={shared.choiceTitle}>{method.label}</span>
                  <span className={shared.choiceHint}>
                    {method.value === 'WALLET' && wallet
                      ? `Balance ${formatPKR(balance)}${short ? ' (top up before paying)' : ''}`
                      : method.hint}
                  </span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>
    </>
  )
}
