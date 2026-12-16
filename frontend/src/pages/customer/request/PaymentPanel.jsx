// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage } from '../../../api/errors'
import { paymentsApi, walletApi } from '../../../api/paymentsApi'
import { LoadingButton } from '../../../components/LoadingButton/LoadingButton'
import { PAYMENT_METHODS, paymentMethodLabel } from '../../../config/booking'
import { useToast } from '../../../hooks/useToast'
import { formatDateTime, formatPKR } from '../../../utils/format'
import { rememberedPaymentMethod } from '../../../utils/paymentPreference'
import { formatCardNumber, paymentBody, validatePaymentDetails } from '../../../utils/validators'
import { Panel } from './RequestCards'
import styles from './Request.module.scss'

const STATUS_TONE = { PAID: 'success', PENDING: 'warning', FAILED: 'danger', REFUNDED: 'secondary' }
const WHAT = { FUEL_PREPAY: 'the fuel', SERVICE: 'the service' }

// Payments of one request (GET /api/payments/requests/:id) and the pay form
// (POST /api/payments/requests/:id/pay).
// The SERVER decides what is due and how much (summary.nextPayment); the
// browser only sends the method, so the amount cannot be tampered with.
export function PaymentPanel({ requestId, data, onPaid }) {
  const toast = useToast()
  const [method, setMethod] = useState(() => rememberedPaymentMethod(requestId) ?? 'CASH')
  const [cardNumber, setCardNumber] = useState('')
  const [mobileNumber, setMobileNumber] = useState('')
  const [errors, setErrors] = useState({})
  const [paying, setPaying] = useState(false)
  const [balance, setBalance] = useState(null)

  const due = data?.summary.nextPayment

  // The wallet balance, only needed when the wallet is chosen
  useEffect(() => {
    if (method !== 'WALLET') return undefined
    let ignore = false
    walletApi
      .mine({ page: 1, limit: 1 })
      .then((wallet) => !ignore && setBalance(Number(wallet.balance)))
      .catch(() => !ignore && setBalance(null))
    return () => {
      ignore = true
    }
  }, [method, data])

  if (!data) return null
  const { summary, payments } = data
  if (!due && payments.length === 0 && !summary.fullyPaid) return null

  const pay = async (event) => {
    event.preventDefault()
    const found = validatePaymentDetails({ method, cardNumber, mobileNumber })
    setErrors(found)
    if (Object.keys(found).length > 0) return
    setPaying(true)
    try {
      const result = await paymentsApi.pay(requestId, paymentBody({ method, cardNumber, mobileNumber }))
      toast.success(result.message, method === 'CASH' ? 'Cash payment noted' : 'Payment done')
      setCardNumber('')
      onPaid()
    } catch (error) {
      // 402: card declined or wallet too low (nothing was charged)
      toast.error(getErrorMessage(error), error?.response?.status === 402 ? 'Payment not completed' : undefined)
      onPaid() // a declined card is saved as FAILED: show it in the list
    } finally {
      setPaying(false)
    }
  }

  const walletShort = method === 'WALLET' && balance !== null && due && balance < due.amount

  return (
    <Panel
      title="Payment"
      icon="bi-credit-card-2-front-fill"
      actions={
        summary.fullyPaid ? (
          <span className="badge rounded-pill text-bg-success">
            <i className="bi bi-check2 me-1" aria-hidden="true" />
            Fully paid
          </span>
        ) : null
      }
    >
      <div className="d-flex flex-column gap-3">
        {due ? (
          <form noValidate onSubmit={pay} className="d-flex flex-column gap-3">
            <div className={styles.due}>
              <div>
                <div className="small text-muted-hm">Due now for {WHAT[due.type]}</div>
                <strong>{formatPKR(due.amount)}</strong>
              </div>
              {due.type === 'FUEL_PREPAY' && (
                <span className="small text-muted-hm" style={{ maxWidth: '18rem' }}>
                  The rider buys your fuel at the pump with this money before setting off.
                </span>
              )}
            </div>

            <fieldset>
              <legend className="form-label">Pay with</legend>
              <div className={styles.methods}>
                {PAYMENT_METHODS.map((option) => (
                  <span key={option.value}>
                    <input
                      type="radio"
                      className="btn-check"
                      name="pay-method"
                      id={`pay-${option.value}`}
                      checked={method === option.value}
                      onChange={() => {
                        setMethod(option.value)
                        setErrors({})
                      }}
                    />
                    <label className="btn btn-sm btn-outline-primary" htmlFor={`pay-${option.value}`}>
                      <i className={`bi ${option.icon} me-1`} aria-hidden="true" />
                      {option.label}
                    </label>
                  </span>
                ))}
              </div>
              <div className="form-text">{PAYMENT_METHODS.find((option) => option.value === method)?.hint}</div>
            </fieldset>

            {method === 'CARD' && (
              <div>
                <label htmlFor="pay-card" className="form-label">
                  Card number
                </label>
                <input
                  id="pay-card"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  className={`form-control ${errors.cardNumber ? 'is-invalid' : ''}`}
                  value={cardNumber}
                  onChange={(event) => setCardNumber(formatCardNumber(event.target.value))}
                  placeholder="4242 4242 4242 4242"
                />
                {errors.cardNumber ? (
                  <div className="invalid-feedback">{errors.cardNumber}</div>
                ) : (
                  <div className="form-text">Simulated gateway: 4000 0000 0000 0002 is always declined.</div>
                )}
              </div>
            )}

            {(method === 'JAZZCASH' || method === 'EASYPAISA') && (
              <div>
                <label htmlFor="pay-mobile" className="form-label">
                  {paymentMethodLabel(method)} account number
                </label>
                <input
                  id="pay-mobile"
                  type="tel"
                  inputMode="tel"
                  className={`form-control ${errors.mobileNumber ? 'is-invalid' : ''}`}
                  value={mobileNumber}
                  onChange={(event) => setMobileNumber(event.target.value)}
                  placeholder="0300-1234567"
                  maxLength={14}
                />
                {errors.mobileNumber && <div className="invalid-feedback">{errors.mobileNumber}</div>}
              </div>
            )}

            {method === 'WALLET' && balance !== null && (
              <div className={`small ${walletShort ? 'text-danger' : 'text-muted-hm'}`}>
                Wallet balance {formatPKR(balance)}.
                {walletShort && (
                  <>
                    {' '}
                    Not enough: <Link to="/customer/wallet">top up your wallet</Link> or choose another method.
                  </>
                )}
              </div>
            )}

            <LoadingButton type="submit" loading={paying} loadingText="Paying…" disabled={Boolean(walletShort)}>
              {method === 'CASH' ? `I will pay ${formatPKR(due.amount)} in cash` : `Pay ${formatPKR(due.amount)}`}
            </LoadingButton>
          </form>
        ) : (
          !summary.fullyPaid && (
            <p className="small text-muted-hm mb-0">
              {/* Only cash is left: nothing more to do online */}
              {Number(summary.waitingForCash) > 0 ? 'Nothing more to pay online.' : summary.message}
            </p>
          )
        )}

        {Number(summary.waitingForCash) > 0 && (
          <div className="alert alert-warning small mb-0">
            <i className="bi bi-cash-coin me-1" aria-hidden="true" />
            Give {formatPKR(summary.waitingForCash)} in cash to the provider. It is marked paid when they confirm it.
          </div>
        )}

        {payments.length > 0 && (
          <div>
            <h4 className="h6 mb-1">History</h4>
            <ul className={styles.paymentList}>
              {payments.map((payment) => (
                <li key={payment.id}>
                  <span>
                    <strong>{payment.type === 'FUEL_PREPAY' ? 'Fuel' : 'Service'}</strong> ·{' '}
                    {paymentMethodLabel(payment.method)}
                    <span className="d-block small text-muted-hm">
                      {formatDateTime(payment.paidAt ?? payment.createdAt)}
                      {payment.reference && ` · ${payment.reference}`}
                      {payment.failureReason && ` · ${payment.failureReason}`}
                    </span>
                  </span>
                  <span className="text-end">
                    <strong>{formatPKR(payment.amount)}</strong>{' '}
                    <span className={`badge rounded-pill text-bg-${STATUS_TONE[payment.status] ?? 'secondary'}`}>
                      {payment.status}
                    </span>
                    {Number(payment.refundedAmount) > 0 && (
                      <span className="d-block small text-muted-hm">{formatPKR(payment.refundedAmount)} refunded</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            <dl className={`${styles.facts} mt-2`}>
              <div>
                <dt>Total price</dt>
                <dd>{formatPKR(summary.totalPrice)}</dd>
              </div>
              <div>
                <dt>Paid</dt>
                <dd>{formatPKR(summary.paid)}</dd>
              </div>
              {Number(summary.refunded) > 0 && (
                <div>
                  <dt>Refunded to wallet</dt>
                  <dd>{formatPKR(summary.refunded)}</dd>
                </div>
              )}
            </dl>
          </div>
        )}
      </div>
    </Panel>
  )
}
