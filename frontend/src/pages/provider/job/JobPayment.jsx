// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useState } from 'react'
import { getErrorMessage } from '../../../api/errors'
import { paymentsApi } from '../../../api/paymentsApi'
import { ConfirmModal } from '../../../components/ConfirmModal/ConfirmModal'
import { LoadingButton } from '../../../components/LoadingButton/LoadingButton'
import { SkeletonText } from '../../../components/Skeleton/Skeleton'
import { paymentMethodLabel } from '../../../config/booking'
import { useToast } from '../../../hooks/useToast'
import { formatDateTime, formatPKR } from '../../../utils/format'
import { Panel } from '../../customer/request/RequestCards'
import page from '../../customer/request/Request.module.scss'
import styles from '../Provider.module.scss'

const STATUS_TONE = { PAID: 'success', PENDING: 'warning', FAILED: 'danger', REFUNDED: 'secondary' }

// Day 10: the money side of a job, for the RIDER.
// Data: GET /api/payments/requests/:id -> { summary, payments } (the same
// call the customer's page makes; the server checks we are its provider).
//   waitingForCash > 0  the customer chose cash: "Cash received" button
//                       (POST /api/payments/requests/:id/cash-received)
//   nextPayment         the customer still has to pay (card/wallet/cash)
//   fullyPaid           done: the customer can now rate the job
export function JobPayment({ requestId, data, onChanged }) {
  const toast = useToast()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const close = useCallback(() => setAsking(false), [])

  if (!data) {
    return (
      <Panel title="Payment" icon="bi-cash-coin">
        <SkeletonText lines={3} />
      </Panel>
    )
  }

  const { summary, payments } = data
  const cash = Number(summary.waitingForCash) || 0

  const confirmCash = async () => {
    setBusy(true)
    try {
      await paymentsApi.cashReceived(requestId)
      toast.success(`${formatPKR(cash)} in cash confirmed. The customer can now rate you.`, 'Cash received')
      setAsking(false)
      onChanged()
    } catch (error) {
      // 409 = nothing waiting any more (e.g. confirmed on another device)
      toast.error(getErrorMessage(error), 'Could not confirm the cash')
      setAsking(false)
      onChanged()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel
      title="Payment"
      icon="bi-cash-coin"
      actions={
        summary.fullyPaid ? (
          <span className="badge rounded-pill text-bg-success">Paid</span>
        ) : (
          <span className="badge rounded-pill text-bg-warning">Not paid yet</span>
        )
      }
    >
      {cash > 0 ? (
        <div className={page.due}>
          <div>
            <span className="small text-muted-hm d-block">Collect in cash</span>
            <strong>{formatPKR(cash)}</strong>
          </div>
          <LoadingButton variant="success" className={styles.bigAction} onClick={() => setAsking(true)}>
            <i className="bi bi-cash-stack me-1" aria-hidden="true" /> Cash received
          </LoadingButton>
        </div>
      ) : summary.fullyPaid ? (
        <p className="text-success fw-semibold mb-0">
          <i className="bi bi-check-circle-fill me-1" aria-hidden="true" /> Paid in full: {formatPKR(summary.paid)}.
        </p>
      ) : summary.nextPayment ? (
        <p className="small mb-0">
          <i className="bi bi-hourglass-split me-1 text-warning" aria-hidden="true" />
          Waiting for the customer to pay <strong>{formatPKR(summary.nextPayment.amount)}</strong> (card, wallet or
          cash). This updates by itself.
        </p>
      ) : (
        <p className="small text-muted-hm mb-0">{summary.message}</p>
      )}

      {payments.length > 0 && (
        <ul className={`${page.paymentList} mt-3`}>
          {payments.map((payment) => (
            <li key={payment.id}>
              <span>
                <strong>{payment.type === 'FUEL_PREPAY' ? 'Fuel' : 'Service'}</strong> ·{' '}
                {paymentMethodLabel(payment.method)}
                <span className="d-block small text-muted-hm">
                  {formatDateTime(payment.paidAt ?? payment.createdAt)}
                  {payment.reference && ` · ${payment.reference}`}
                </span>
              </span>
              <span className="text-end">
                <strong>{formatPKR(payment.amount)}</strong>{' '}
                <span className={`badge rounded-pill text-bg-${STATUS_TONE[payment.status] ?? 'secondary'}`}>
                  {payment.status}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}

      <ConfirmModal
        show={asking}
        title={`Did you receive ${formatPKR(cash)}?`}
        icon="bi-cash-stack"
        variant="success"
        message="Only confirm once the cash is in your hand. The customer's payment is then marked as paid."
        confirmLabel="Yes, I have it"
        cancelLabel="Not yet"
        loading={busy}
        onConfirm={confirmCash}
        onCancel={close}
      />
    </Panel>
  )
}
