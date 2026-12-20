// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage, getFieldErrors } from '../../api/errors'
import { partnersApi } from '../../api/partnersApi'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { ProgressSteps } from '../../components/ProgressSteps/ProgressSteps'
import { usePartner } from '../../hooks/usePartner'
import { useToast } from '../../hooks/useToast'
import shared from '../customer/Customer.module.scss'
import { BusinessDocument } from './BusinessDocument'
import { DetailsFields, LocationField, ServicesField } from './BusinessForm'
import {
  businessForm,
  detailsBody,
  locationBody,
  onlyChanged,
  servicesBody,
  typeInfo,
  validateDetails,
  validateLocation,
  validateServices,
} from './partnerConfig'
import { BusinessPlaceholder, PartnerBadge, PartnerStatusCard } from './PartnerStatus'

const STEPS = [
  { label: 'Business details', icon: 'store' },
  { label: 'Location', icon: 'pin' },
  { label: 'Services', icon: 'tools' },
  { label: 'Document', icon: 'document' },
  { label: 'Approval', icon: 'check' },
]
const DOCUMENT_STEP = 3
const STATUS_STEP = 4

// Where to start: a rejected business goes straight to the document (that
// is what re-submits it); one that already sent its document sees its status
function firstStep(business) {
  if (business.verificationStatus === 'REJECTED') return DOCUMENT_STEP
  if (business.verificationStatus === 'APPROVED' || business.documentUrl) return STATUS_STEP
  return 0
}

// /partner/onboarding: what a new petrol pump or workshop fills in after
// registering. Every step SAVES before moving on (closing the tab loses
// nothing), and only the fields that changed are sent:
//   1 Details   PATCH /api/partners/me { businessName, area, address, businessPhone }
//   2 Location  PATCH /api/partners/me { lat, lng }
//   3 Services  PATCH /api/partners/me { services }
//   4 Document  POST  /api/partners/me/documents (a REJECTED business -> PENDING)
//   5 Approval  the status screen, which checks again every 30 s
export default function OnboardingPage() {
  const { business, loading, error, setBusiness } = usePartner()
  if (loading || error) {
    return (
      <div className={shared.page}>
        <PageHeader title="Set up your business" />
        <BusinessPlaceholder />
      </div>
    )
  }
  return <Wizard business={business} setBusiness={setBusiness} />
}

function Wizard({ business, setBusiness }) {
  const toast = useToast()
  const [step, setStep] = useState(() => firstStep(business))
  const [form, setForm] = useState(() => businessForm(business))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const status = business.verificationStatus
  const rejected = status === 'REJECTED'

  const go = (index) => {
    setErrors({})
    setStep(index)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const change = (values) => {
    setForm((current) => ({ ...current, ...values }))
    setErrors((current) => {
      const next = { ...current }
      for (const key of Object.keys(values)) delete next[key]
      if ('lat' in values) delete next.location
      return next
    })
  }
  const onField = (field) => (event) => change({ [field]: event.target.value })

  // Check THIS step, save what changed, then move on
  const next = async (event) => {
    event.preventDefault()
    const [found, body] =
      step === 0
        ? [validateDetails(form), detailsBody(form)]
        : step === 1
          ? [validateLocation(form), locationBody(form)]
          : [validateServices(business.type, form.services), servicesBody(form)]
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const changes = onlyChanged(body, business)
    if (Object.keys(changes).length === 0) {
      go(step + 1)
      return
    }
    setSaving(true)
    try {
      setBusiness(await partnersApi.update(changes))
      go(step + 1)
    } catch (failure) {
      const fields = getFieldErrors(failure)
      if (fields.lat || fields.lng) fields.location = fields.lat || fields.lng
      setErrors(fields)
      toast.error(getErrorMessage(failure), 'Could not save this step') // e.g. 400 service not allowed
    } finally {
      setSaving(false)
    }
  }

  const sendForReview = () => {
    go(STATUS_STEP)
    if (status === 'PENDING') toast.success('An admin checks it, usually within one working day.', 'Application sent')
  }

  const type = typeInfo(business.type)
  const location = form.lat !== null ? { lat: form.lat, lng: form.lng } : null

  return (
    <div className={shared.page}>
      <PageHeader
        title={
          rejected
            ? 'Fix and re-submit your business'
            : status === 'APPROVED'
              ? 'Your business details'
              : 'Set up your business'
        }
        subtitle="Five short steps. Each one is saved as you go."
        actions={<PartnerBadge status={status} />}
      />

      {rejected && (
        <div className="alert alert-danger d-flex gap-2 mb-0" role="alert">
          <i className="bi bi-chat-square-text-fill" aria-hidden="true" />
          <div>
            <strong>The admin said:</strong> {business.rejectionReason || 'No reason was given.'}
            <div className="small">
              Fix your details if needed, then upload the corrected document: that sends your application again.
            </div>
          </div>
        </div>
      )}

      <ProgressSteps steps={STEPS} current={step} onStepClick={go} label="Business onboarding progress" />

      {step === STATUS_STEP ? (
        <>
          <PartnerStatusCard />
          <section className={`card ${shared.section}`} aria-labelledby="onb-summary">
            <div className={shared.sectionHeader}>
              <h3 id="onb-summary">What you sent</h3>
            </div>
            <div className={shared.sectionBody}>
              <dl className={shared.facts}>
                <div>
                  <dt>Business</dt>
                  <dd>
                    {business.businessName} · {type.label}
                  </dd>
                </div>
                <div>
                  <dt>Address</dt>
                  <dd>
                    {business.address} ({business.area})
                  </dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd>{business.phone || '—'}</dd>
                </div>
                <div>
                  <dt>Services</dt>
                  <dd>{(business.services ?? []).map((service) => service.name).join(', ') || '—'}</dd>
                </div>
                <div>
                  <dt>Map point</dt>
                  <dd>
                    {Number(business.lat).toFixed(5)}, {Number(business.lng).toFixed(5)}
                  </dd>
                </div>
                <div>
                  <dt>Document</dt>
                  <dd>{business.documentUrl ? 'Uploaded' : 'Missing'}</dd>
                </div>
              </dl>
            </div>
            <div className={`${shared.sectionBody} border-top d-flex flex-wrap justify-content-between gap-2`}>
              <button type="button" className="btn btn-outline-secondary" onClick={() => go(0)}>
                <i className="bi bi-pencil me-1" aria-hidden="true" /> Edit my details
              </button>
              <Link to="/partner/profile" className="btn btn-outline-primary">
                Business profile
              </Link>
            </div>
          </section>
        </>
      ) : (
        <form className={`card ${shared.section}`} onSubmit={next} noValidate aria-labelledby="onb-step-title">
          <div className={shared.sectionHeader}>
            <h3 id="onb-step-title">
              Step {step + 1}: {STEPS[step].label}
            </h3>
          </div>
          <div className={shared.sectionBody}>
            {step === 0 && <DetailsFields form={form} errors={errors} onField={onField} type={business.type} />}

            {step === 1 && (
              <LocationField value={location} onChange={(point) => change(point)} error={errors.location} />
            )}

            {step === 2 && (
              <ServicesField
                type={business.type}
                value={form.services}
                onChange={(services) => change({ services })}
                error={errors.services}
              />
            )}

            {step === DOCUMENT_STEP && (
              <>
                <p className="small text-muted-hm">
                  The admin checks this document before your business goes live. It is uploaded as soon as you choose
                  it; only Hamraah admins can see it.
                </p>
                <BusinessDocument url={business.documentUrl} rejected={rejected} onUploaded={setBusiness} />
              </>
            )}
          </div>

          <div className={`${shared.sectionBody} border-top d-flex flex-wrap justify-content-between gap-2`}>
            {step > 0 ? (
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => go(step - 1)}
                disabled={saving}
              >
                <i className="bi bi-arrow-left me-1" aria-hidden="true" /> Back
              </button>
            ) : status === 'APPROVED' ? (
              <Link to="/partner" className="btn btn-outline-secondary">
                Back to dashboard
              </Link>
            ) : (
              <span />
            )}

            {step < DOCUMENT_STEP ? (
              <LoadingButton type="submit" variant="primary" loading={saving} loadingText="Saving…">
                Save and continue <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
              </LoadingButton>
            ) : (
              <div className="d-flex flex-column align-items-end gap-1">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!business.documentUrl || rejected}
                  onClick={sendForReview}
                >
                  <i className="bi bi-send-check me-1" aria-hidden="true" />
                  {status === 'APPROVED' ? 'See my status' : 'Send for approval'}
                </button>
                {rejected && <span className="small text-danger">Upload a corrected document to re-submit.</span>}
              </div>
            )}
          </div>
        </form>
      )}
    </div>
  )
}
