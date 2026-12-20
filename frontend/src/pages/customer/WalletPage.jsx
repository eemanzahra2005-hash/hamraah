// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { getErrorMessage, getFieldErrors } from '../../api/errors'
import { walletApi } from '../../api/paymentsApi'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Reveal } from '../../components/Reveal/Reveal'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { PAYMENT_METHODS } from '../../config/booking'
import { useToast } from '../../hooks/useToast'
import { formatDateTime, formatPKR } from '../../utils/format'
import { formatCardNumber, paymentBody, validatePaymentDetails } from '../../utils/validators'
import styles from './Customer.module.scss'

const PAGE_SIZE = 10
const QUICK_AMOUNTS = [500, 1000, 2000, 5000]
// Only real gateways can top up (not cash, not the wallet itself)
const TOP_UP_METHODS = PAYMENT_METHODS.filter((method) => method.gateway)

// /customer/wallet: GET /api/wallet/me (balance + ledger, paginated) and
// POST /api/wallet/top-up. Refunds of cancelled requests also land here.
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export default function WalletPage() {
  const toast = useToast()
  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)
  const [wallet, setWallet] = useState(null)
  const [status, setStatus] = useState('loading')

  const [form, setForm] = useState({ amount: '', method: 'CARD', cardNumber: '', mobileNumber: '' })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    walletApi
      .mine({ page, limit: PAGE_SIZE }, controller.signal)
      .then((data) => {
        setWallet(data)
        setStatus('done')
      })
      .catch(() => !controller.signal.aborted && setStatus('error'))
    return () => controller.abort()
  }, [page, reload])

  const limits = wallet?.topUpLimits ?? { min: 100, max: 20000 }
  const change = (field) => (event) => {
    const value = field === 'cardNumber' ? formatCardNumber(event.target.value) : event.target.value
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const topUp = async (event) => {
    event.preventDefault()
    const amount = Number(form.amount)
    const found = validatePaymentDetails(form)
    if (!Number.isFinite(amount) || amount < limits.min || amount > limits.max) {
      found.amount = `Enter an amount from ${formatPKR(limits.min)} to ${formatPKR(limits.max)}.`
    }
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSaving(true)
    try {
      const result = await walletApi.topUp({ amount, ...paymentBody(form) })
      toast.success(result.message, 'Wallet topped up')
      setForm((current) => ({ ...current, amount: '', cardNumber: '' }))
      setPage(1)
      setReload((value) => value + 1)
    } catch (error) {
      setErrors(getFieldErrors(error))
      toast.error(getErrorMessage(error), error?.response?.status === 402 ? 'Payment declined' : undefined)
    } finally {
      setSaving(false)
    }
  }

  const transactions = wallet?.transactions
  const totalPages = transactions?.meta.totalPages ?? 0

  return (
    <div className={styles.page}>
      <PageHeader title="Wallet" subtitle="Pay for jobs in one tap. Refunds of cancelled requests come back here." />

      <Reveal className="row g-3" stagger>
        <div className="col-lg-5">
          <section className={`card ${styles.section}`}>
            <div className={styles.sectionBody}>
              <div className="small text-muted-hm">Current balance</div>
              {status === 'loading' && !wallet ? (
                <Skeleton width="60%" height={36} className="my-2" />
              ) : (
                <div className="display-6 fw-bold text-primary my-1">{formatPKR(wallet?.balance)}</div>
              )}
              <hr />
              <form noValidate onSubmit={topUp} className="d-flex flex-column gap-3">
                <h3 className="h6 mb-0">Top up</h3>
                <div>
                  <label htmlFor="top-up-amount" className="form-label">
                    Amount (PKR)
                  </label>
                  <input
                    id="top-up-amount"
                    type="number"
                    inputMode="numeric"
                    min={limits.min}
                    max={limits.max}
                    step="1"
                    className={`form-control ${errors.amount ? 'is-invalid' : ''}`}
                    value={form.amount}
                    onChange={change('amount')}
                    aria-describedby="top-up-help"
                  />
                  {errors.amount && <div className="invalid-feedback">{errors.amount}</div>}
                  <div id="top-up-help" className="d-flex flex-wrap gap-1 mt-2">
                    {QUICK_AMOUNTS.map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        className={`btn btn-sm ${Number(form.amount) === amount ? 'btn-primary' : 'btn-outline-secondary'}`}
                        onClick={() => setForm((current) => ({ ...current, amount: String(amount) }))}
                      >
                        {formatPKR(amount)}
                      </button>
                    ))}
                  </div>
                </div>

                <fieldset>
                  <legend className="form-label">Pay with</legend>
                  <div className="d-flex flex-wrap gap-2">
                    {TOP_UP_METHODS.map((option) => (
                      <span key={option.value}>
                        <input
                          type="radio"
                          className="btn-check"
                          name="top-up-method"
                          id={`top-up-${option.value}`}
                          checked={form.method === option.value}
                          onChange={() => setForm((current) => ({ ...current, method: option.value }))}
                        />
                        <label className="btn btn-sm btn-outline-primary" htmlFor={`top-up-${option.value}`}>
                          <i className={`bi ${option.icon} me-1`} aria-hidden="true" />
                          {option.label}
                        </label>
                      </span>
                    ))}
                  </div>
                </fieldset>

                {form.method === 'CARD' ? (
                  <div>
                    <label htmlFor="top-up-card" className="form-label">
                      Card number
                    </label>
                    <input
                      id="top-up-card"
                      inputMode="numeric"
                      autoComplete="cc-number"
                      className={`form-control ${errors.cardNumber ? 'is-invalid' : ''}`}
                      value={form.cardNumber}
                      onChange={change('cardNumber')}
                      placeholder="4242 4242 4242 4242"
                    />
                    {errors.cardNumber ? (
                      <div className="invalid-feedback">{errors.cardNumber}</div>
                    ) : (
                      <div className="form-text">Simulated gateway: no real money moves.</div>
                    )}
                  </div>
                ) : (
                  <div>
                    <label htmlFor="top-up-mobile" className="form-label">
                      Mobile account number
                    </label>
                    <input
                      id="top-up-mobile"
                      type="tel"
                      inputMode="tel"
                      maxLength={14}
                      className={`form-control ${errors.mobileNumber ? 'is-invalid' : ''}`}
                      value={form.mobileNumber}
                      onChange={change('mobileNumber')}
                      placeholder="0300-1234567"
                    />
                    {errors.mobileNumber && <div className="invalid-feedback">{errors.mobileNumber}</div>}
                  </div>
                )}

                <LoadingButton type="submit" loading={saving} loadingText="Adding money…">
                  Add {form.amount ? formatPKR(form.amount) : 'money'}
                </LoadingButton>
              </form>
            </div>
          </section>
        </div>

        <div className="col-lg-7">
          <section className={`card ${styles.section}`}>
            <div className={styles.sectionHeader}>
              <h3>Transactions</h3>
              {transactions && <span className="small text-muted-hm">{transactions.meta.total} in total</span>}
            </div>
            <div className={styles.sectionBody} aria-busy={status === 'loading'}>
              {status === 'error' && !wallet ? (
                <EmptyState
                  compact
                  tone="danger"
                  icon="bi-wifi-off"
                  title="Could not load your wallet"
                  action={
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setReload((v) => v + 1)}>
                      Try again
                    </button>
                  }
                />
              ) : !transactions ? (
                Array.from({ length: 4 }, (_, i) => <Skeleton key={i} height={44} className="mb-2" />)
              ) : transactions.data.length === 0 ? (
                <EmptyState
                  compact
                  icon="bi-wallet2"
                  title="No transactions yet"
                  message="Top-ups, wallet payments and refunds will be listed here."
                />
              ) : (
                <ul className="list-unstyled mb-0">
                  {transactions.data.map((row) => (
                    <li key={row.id} className={`${styles.requestRow} ${styles.plainRow}`}>
                      <span className={`icon-tile ${row.type === 'CREDIT' ? 'text-success' : 'text-danger'}`}>
                        <i
                          className={`bi ${row.type === 'CREDIT' ? 'bi-arrow-down-left' : 'bi-arrow-up-right'}`}
                          aria-hidden="true"
                        />
                      </span>
                      <div className={styles.rowMain}>
                        <div className={styles.rowTitle}>{row.reason}</div>
                        <div className={styles.rowSub}>{formatDateTime(row.createdAt)}</div>
                      </div>
                      <div className={styles.rowEnd}>
                        <strong className={row.type === 'CREDIT' ? 'text-success' : 'text-danger'}>
                          {row.type === 'CREDIT' ? '+' : '−'}
                          {formatPKR(row.amount)}
                        </strong>
                        <div className={styles.rowSub}>Balance {formatPKR(row.balanceAfter)}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {totalPages > 1 && (
                <nav className="d-flex justify-content-between align-items-center mt-3" aria-label="Transaction pages">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    disabled={page <= 1}
                    onClick={() => setPage((value) => value - 1)}
                  >
                    Previous
                  </button>
                  <span className="small text-muted-hm">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    disabled={page >= totalPages}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Next
                  </button>
                </nav>
              )}
            </div>
          </section>
        </div>
      </Reveal>
    </div>
  )
}
