// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getErrorMessage } from '../../api/errors'
import { requestsApi } from '../../api/requestsApi'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { PriceBreakdown } from '../../components/PriceBreakdown/PriceBreakdown'
import { Stars } from '../../components/RatingInput/RatingInput'
import { Reveal } from '../../components/Reveal/Reveal'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { StatusBadge } from '../../components/StatusBadge/StatusBadge'
import { StatusTimeline } from '../../components/StatusTimeline/StatusTimeline'
import { describeDetails } from '../../config/booking'
import { RECEIPT_TEXT, RECEIPT_TONE } from '../../config/receipt'
import { isActiveStatus } from '../../config/requestStatus'
import { useToast } from '../../hooks/useToast'
import { backendFileUrl, formatDateTime, formatPKR, shortId } from '../../utils/format'
import { downloadInvoice } from '../../utils/invoice'
import { PROVIDER_VEHICLE_TYPES } from '../../utils/validators'
import { Panel, RequestFacts } from '../customer/request/RequestCards'
import shared from '../customer/Customer.module.scss'

const RUNNING_CHECK_MS = 30_000 // a running job is checked again every 30 s

// Day 11: /partner/jobs/:id, one job of my team, read only.
//   GET /api/requests/:id          (as PARTNER: the customer's name only,
//                                   no phone, no OTP, no OCR text)
//   GET /api/requests/:id/history  (the timeline)
// A completed job has its invoice (the partner's copy hides the
// customer's phone and email).
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export default function JobDetailPage() {
  const { id } = useParams()
  const toast = useToast()
  const [version, setVersion] = useState(0)
  const reload = () => setVersion((value) => value + 1)
  // Saved WITH the id: another job's data is never shown under this id
  const [job, setJob] = useState({ id: null, request: null, error: null })
  const [history, setHistory] = useState({ id: null, rows: [] })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    requestsApi
      .get(id, controller.signal)
      .then((request) => setJob({ id, request, error: null }))
      .catch((error) => {
        if (controller.signal.aborted) return
        const failure = { status: error?.response?.status ?? null, message: getErrorMessage(error) }
        // A failed re-check keeps the last good copy on screen
        setJob((current) => (current.id === id && current.request ? current : { id, request: null, error: failure }))
      })
    requestsApi
      .history(id, controller.signal)
      .then((rows) => setHistory({ id, rows }))
      .catch(() => {}) // the timeline falls back to the current status
    return () => controller.abort() // leaving the page cancels both calls
  }, [id, version])

  const request = job.id === id ? job.request : null
  const loadError = job.id === id ? job.error : null
  const running = isActiveStatus(request?.status)

  // The partner gets no live events for a job, so a running one is asked
  // for again every 30 s (only while the tab is visible)
  useEffect(() => {
    if (!running) return undefined
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') setVersion((value) => value + 1)
    }, RUNNING_CHECK_MS)
    return () => clearInterval(timer)
  }, [running])

  const saveInvoice = async () => {
    setBusy(true)
    try {
      await downloadInvoice(id)
    } catch (error) {
      toast.error(error.message, 'Invoice not ready')
    } finally {
      setBusy(false)
    }
  }

  const back = { to: '/partner/jobs', label: 'Jobs' }

  if (loadError) {
    const notFound = [400, 403, 404].includes(loadError.status) // 403: not one of MY team's jobs
    return (
      <div className={shared.page}>
        <PageHeader title="Job" back={back} />
        <div className="card">
          <EmptyState
            tone="danger"
            icon={notFound ? 'bi-search' : 'bi-wifi-off'}
            title={notFound ? 'Job not found' : 'Could not load the job'}
            message={notFound ? 'This job does not exist or was not done by your team.' : loadError.message}
            action={
              notFound ? (
                <Link to="/partner/jobs" className="btn btn-primary">
                  Back to jobs
                </Link>
              ) : (
                <button type="button" className="btn btn-primary" onClick={reload}>
                  Try again
                </button>
              )
            }
          />
        </div>
      </div>
    )
  }

  if (!request) {
    return (
      <div className={shared.page} aria-busy="true">
        <PageHeader title="Job" back={back} />
        <Reveal className="row g-3" stagger>
          <div className="col-lg-7 d-flex flex-column gap-3">
            <Skeleton height={220} radius="1rem" />
            <div className="card p-3">
              <SkeletonText lines={5} />
            </div>
          </div>
          <div className="col-lg-5">
            <div className="card p-3">
              <SkeletonText lines={6} />
            </div>
          </div>
        </Reveal>
      </div>
    )
  }

  const { status, provider } = request
  const done = status === 'COMPLETED'
  const price = request.finalPrice ?? request.priceEstimate
  const vehicle = PROVIDER_VEHICLE_TYPES.find((type) => type.value === provider?.vehicleType)?.label

  return (
    <div className={shared.page}>
      <PageHeader
        title={`${request.service.name} ${shortId(request.id)}`}
        subtitle={`Booked ${formatDateTime(request.createdAt)}`}
        back={back}
        actions={
          <div className="d-flex align-items-center gap-2">
            <StatusBadge status={status} />
            <button type="button" className="btn btn-sm btn-outline-primary" onClick={reload}>
              <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" /> Refresh
            </button>
          </div>
        }
      />

      <Reveal className="row g-3" stagger>
        <div className="col-lg-7 d-flex flex-column gap-3">
          <Panel title="Timeline" icon="bi-list-check">
            <StatusTimeline history={history.id === id ? history.rows : []} status={status} />
          </Panel>

          <Panel title="Job details" icon="bi-card-checklist">
            <RequestFacts request={request} detailsText={describeDetails(request.service.code, request.details)} />
          </Panel>

          {request.service.code === 'FUEL' && status !== 'CANCELLED' && (
            <ReceiptResult check={request.receiptCheck} status={status} />
          )}
        </div>

        <aside className="col-lg-5 d-flex flex-column gap-3">
          <Panel title="Your provider" icon="bi-person-badge-fill">
            {provider ? (
              <>
                <p className="fw-bold mb-1">{provider.name}</p>
                <p className="small text-muted-hm mb-2">
                  {vehicle ?? '—'}
                  {provider.ratingCount > 0 && (
                    <>
                      {' · '}
                      <Stars value={provider.ratingAvg} count={provider.ratingCount} />
                    </>
                  )}
                </p>
                {provider.phone && (
                  <a className="btn btn-sm btn-outline-primary" href={`tel:${provider.phone}`}>
                    <i className="bi bi-telephone-fill me-1" aria-hidden="true" /> Call {provider.phone}
                  </a>
                )}
              </>
            ) : (
              <p className="small text-muted-hm mb-0">No provider was assigned.</p>
            )}
          </Panel>

          <Panel title="Customer" icon="bi-person-fill">
            <p className="fw-bold mb-1">{request.customer?.name ?? 'Customer'}</p>
            <p className="small text-muted-hm mb-0">
              <i className="bi bi-shield-lock me-1" aria-hidden="true" />
              The customer&apos;s phone number stays private: only the provider on the job sees it.
            </p>
          </Panel>

          <Panel title={request.finalPrice !== null ? 'Final price' : 'Price estimate'} icon="bi-receipt">
            <PriceBreakdown
              breakdown={request.priceBreakdown}
              total={price}
              totalLabel={request.finalPrice !== null ? 'Final price' : 'Estimated total'}
              note={
                request.service.code === 'FUEL'
                  ? 'Fuel money goes to the pump; Hamraah takes its commission on the service part only.'
                  : 'The rider’s share after commission is on the Earnings page.'
              }
            />
          </Panel>

          <Panel title="Invoice" icon="bi-file-earmark-pdf">
            {done ? (
              <div className="d-grid gap-2">
                <LoadingButton
                  variant="outline-primary"
                  loading={busy}
                  loadingText="Preparing PDF…"
                  onClick={saveInvoice}
                >
                  <i className="bi bi-download me-1" aria-hidden="true" /> Download invoice
                </LoadingButton>
                <p className="small text-muted-hm mb-0 text-center">Job total {formatPKR(price)}</p>
              </div>
            ) : (
              <p className="small text-muted-hm mb-0">
                {status === 'CANCELLED'
                  ? 'Cancelled jobs have no invoice.'
                  : 'The invoice is ready once the job is completed.'}
              </p>
            )}
          </Panel>
        </aside>
      </Reveal>
    </div>
  )
}

// The OCR check of the pump receipt (Day 5): does it match the order?
// Read only here: the rider uploads it, Hamraah support reviews it.
function ReceiptResult({ check, status }) {
  if (!check) {
    if (status !== 'COMPLETED') return null
    return (
      <Panel title="Fuel receipt check" icon="bi-receipt">
        <p className="small text-muted-hm mb-0">
          <i className="bi bi-hourglass-split me-1" aria-hidden="true" />
          The rider has not uploaded the pump receipt yet. Hamraah reads it and checks the litres and the amount.
        </p>
      </Panel>
    )
  }
  const decided = check.review?.status ?? check.status
  const tone = RECEIPT_TONE[decided] ?? 'secondary'
  return (
    <Panel
      title="Fuel receipt check"
      icon="bi-receipt"
      actions={<span className={`badge rounded-pill text-bg-${tone}`}>{decided}</span>}
    >
      <p className={`small text-${tone}-emphasis mb-3`}>{RECEIPT_TEXT[decided]}</p>
      <dl className={shared.facts}>
        <div>
          <dt>Litres on receipt</dt>
          <dd>
            {check.litresRead ?? '—'} L <span className="small text-muted-hm">(expected {check.expectedLitres} L)</span>
          </dd>
        </div>
        <div>
          <dt>Amount on receipt</dt>
          <dd>
            {check.amountRead !== null ? formatPKR(check.amountRead) : '—'}{' '}
            <span className="small text-muted-hm">(expected {formatPKR(check.expectedAmount)})</span>
          </dd>
        </div>
        <div>
          <dt>Checked</dt>
          <dd>{formatDateTime(check.checkedAt)}</dd>
        </div>
      </dl>
      {check.review && (
        <p className="small mt-2 mb-0">
          <i className="bi bi-person-check me-1" aria-hidden="true" />
          Reviewed by Hamraah support on {formatDateTime(check.review.at)}: {check.review.note}
        </p>
      )}
      {check.imageUrl && (
        <a
          href={backendFileUrl(check.imageUrl)}
          target="_blank"
          rel="noreferrer"
          className="btn btn-sm btn-link px-0 mt-2"
        >
          <i className="bi bi-image me-1" aria-hidden="true" /> View the receipt photo
        </a>
      )}
    </Panel>
  )
}
