// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage, getFieldErrors } from '../../api/errors'
import { partnersApi } from '../../api/partnersApi'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Reveal } from '../../components/Reveal/Reveal'
import { usePartner } from '../../hooks/usePartner'
import { useToast } from '../../hooks/useToast'
import { formatDateTime } from '../../utils/format'
import shared from '../customer/Customer.module.scss'
import { BusinessDocument } from './BusinessDocument'
import { DetailsFields, LocationField, ServicesField } from './BusinessForm'
import {
  businessForm,
  detailsBody,
  locationBody,
  onlyChanged,
  servicesBody,
  validateDetails,
  validateLocation,
  validateServices,
} from './partnerConfig'
import { BusinessPlaceholder, PartnerBadge, PartnerStatusCard } from './PartnerStatus'

// The whole PATCH body of the form (onlyChanged() then keeps the changes)
const fullBody = (form) => ({ ...detailsBody(form), ...locationBody(form), ...servicesBody(form) })

// Day 11: /partner/profile, the business as customers and admins see it:
// details, map point and services (PATCH /api/partners/me, only what
// changed) and the document (view it, or replace it). Open in every status,
// so a pending or rejected business can fix things here too. The owner's
// own name, phone and password are on /partner/account.
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export default function ProfilePage() {
  const { business, loading, error, setBusiness } = usePartner()
  if (loading || error) {
    return (
      <div className={shared.page}>
        <PageHeader title="Business profile" />
        <BusinessPlaceholder />
      </div>
    )
  }
  return <ProfileForm business={business} setBusiness={setBusiness} />
}

function ProfileForm({ business, setBusiness }) {
  const toast = useToast()
  const [form, setForm] = useState(() => businessForm(business))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const status = business.verificationStatus
  const changes = onlyChanged(fullBody(form), business)
  const dirty = Object.keys(changes).length > 0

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

  const save = async (event) => {
    event.preventDefault()
    const found = {
      ...validateDetails(form),
      ...validateLocation(form),
      ...validateServices(business.type, form.services),
    }
    setErrors(found)
    if (Object.keys(found).length > 0) {
      toast.error('Fix the marked fields first.', 'Not saved')
      return
    }
    setSaving(true)
    try {
      const saved = await partnersApi.update(changes)
      setBusiness(saved)
      setForm(businessForm(saved)) // the saved values become the new "original"
      toast.success('Customers see the new details at once.', 'Business profile saved')
    } catch (failure) {
      const fields = getFieldErrors(failure)
      if (fields.lat || fields.lng) fields.location = fields.lat || fields.lng
      setErrors(fields)
      toast.error(getErrorMessage(failure), 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  const undo = () => {
    setForm(businessForm(business))
    setErrors({})
  }

  return (
    <div className={shared.page}>
      <PageHeader
        title="Business profile"
        subtitle="What customers see on the map and what the admin approved."
        actions={<PartnerBadge status={status} />}
      />

      {status !== 'APPROVED' && <PartnerStatusCard compact />}

      <Reveal className="row g-3" stagger>
        <div className="col-lg-8">
          <form className="d-flex flex-column gap-3" onSubmit={save} noValidate aria-label="Business details">
            <section className={`card ${shared.section}`} aria-labelledby="profile-details">
              <div className={shared.sectionHeader}>
                <h3 id="profile-details">
                  <i className="bi bi-shop me-2 text-primary" aria-hidden="true" />
                  Business details
                </h3>
              </div>
              <div className={shared.sectionBody}>
                <DetailsFields form={form} errors={errors} onField={onField} type={business.type} />
              </div>
            </section>

            <section className={`card ${shared.section}`} aria-labelledby="profile-location">
              <div className={shared.sectionHeader}>
                <h3 id="profile-location">
                  <i className="bi bi-geo-alt-fill me-2 text-primary" aria-hidden="true" />
                  Location
                </h3>
              </div>
              <div className={shared.sectionBody}>
                <LocationField
                  value={form.lat !== null ? { lat: form.lat, lng: form.lng } : null}
                  onChange={(point) => change(point)}
                  error={errors.location}
                />
              </div>
            </section>

            <section className={`card ${shared.section}`} aria-labelledby="profile-services">
              <div className={shared.sectionHeader}>
                <h3 id="profile-services">
                  <i className="bi bi-grid-fill me-2 text-primary" aria-hidden="true" />
                  Services
                </h3>
              </div>
              <div className={shared.sectionBody}>
                <ServicesField
                  type={business.type}
                  value={form.services}
                  onChange={(services) => change({ services })}
                  error={errors.services}
                />
              </div>
            </section>

            <div className="card">
              <div className={`${shared.sectionBody} d-flex flex-wrap align-items-center justify-content-end gap-2`}>
                <span className="small text-muted-hm me-auto" aria-live="polite">
                  {dirty ? 'You have unsaved changes.' : 'Everything is saved.'}
                </span>
                <button type="button" className="btn btn-outline-secondary" onClick={undo} disabled={!dirty || saving}>
                  Undo changes
                </button>
                <LoadingButton type="submit" loading={saving} loadingText="Saving…" disabled={!dirty}>
                  <i className="bi bi-check2 me-1" aria-hidden="true" /> Save changes
                </LoadingButton>
              </div>
            </div>
          </form>
        </div>

        <aside className="col-lg-4 d-flex flex-column gap-3">
          <section className={`card ${shared.section}`} aria-labelledby="profile-document">
            <div className={shared.sectionHeader}>
              <h3 id="profile-document">
                <i className="bi bi-file-earmark-check me-2 text-primary" aria-hidden="true" />
                Document
              </h3>
            </div>
            <div className={shared.sectionBody}>
              <BusinessDocument url={business.documentUrl} rejected={status === 'REJECTED'} onUploaded={setBusiness} />
              {status === 'APPROVED' && (
                <p className="small text-muted-hm mt-2 mb-0">
                  Replacing it keeps your approval; the admin can still see the newest file.
                </p>
              )}
            </div>
          </section>

          <section className={`card ${shared.section}`} aria-labelledby="profile-facts">
            <div className={shared.sectionHeader}>
              <h3 id="profile-facts">Approval</h3>
            </div>
            <div className={shared.sectionBody}>
              <dl className={shared.facts}>
                <div>
                  <dt>Status</dt>
                  <dd>
                    <PartnerBadge status={status} />
                  </dd>
                </div>
                {business.verifiedAt && (
                  <div>
                    <dt>{status === 'APPROVED' ? 'Approved on' : 'Checked on'}</dt>
                    <dd>{formatDateTime(business.verifiedAt)}</dd>
                  </div>
                )}
                <div>
                  <dt>Registered</dt>
                  <dd>{business.createdAt ? formatDateTime(business.createdAt) : '—'}</dd>
                </div>
              </dl>
              <Link to="/partner/account" className="btn btn-sm btn-outline-secondary mt-3">
                <i className="bi bi-person-gear me-1" aria-hidden="true" /> Account and password
              </Link>
            </div>
          </section>
        </aside>
      </Reveal>
    </div>
  )
}
