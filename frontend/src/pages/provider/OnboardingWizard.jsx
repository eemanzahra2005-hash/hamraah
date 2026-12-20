// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import { getErrorMessage, getFieldErrors } from '../../api/errors'
import { providerApi } from '../../api/providerApi'
import { serviceTypesApi } from '../../api/serviceTypesApi'
import { usersApi } from '../../api/usersApi'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { ProgressSteps } from '../../components/ProgressSteps/ProgressSteps'
import { SkeletonText } from '../../components/Skeleton/Skeleton'
import { DOCUMENT_SLOTS, MAX_DOCUMENT_MB, missingDocuments } from '../../config/providerDocuments'
import { selectCurrentUser, userUpdated } from '../../features/auth/authSlice'
import { useProvider } from '../../hooks/useProvider'
import { useToast } from '../../hooks/useToast'
import {
  PROVIDER_VEHICLE_TYPES,
  SUPPORTED_CITIES,
  normalisePhone,
  normalisePlate,
  validateProfile,
  validateWorkDetails,
} from '../../utils/validators'
import shared from '../customer/Customer.module.scss'
import { ApprovalBadge } from './ApprovalStatus'
import { DocumentSlot } from './DocumentSlot'
import styles from './Provider.module.scss'
import { ServicesPicker, VehicleFields } from './WorkDetails'

const STEPS = [
  { label: 'Personal details', icon: 'id-card', fields: ['name', 'phone', 'city'] },
  { label: 'Services', icon: 'tools', fields: ['services'] },
  { label: 'Vehicle', icon: 'scooter', fields: ['vehicleType', 'vehicleNumber', 'vehicleModel'] },
  { label: 'Documents', icon: 'document', fields: [] },
  { label: 'Review & submit', icon: 'check', fields: [] },
]

// Only the errors of ONE step's fields (the others are checked later)
const pick = (errors, fields) => Object.fromEntries(Object.entries(errors).filter(([key]) => fields.includes(key)))

// /provider/onboarding: what a new provider fills in after registering.
// Every step SAVES before moving on, so closing the tab loses nothing:
//   1 Personal   PATCH /api/users/me      { name, phone, city }
//   2 Services   PATCH /api/providers/me  { services }
//   3 Vehicle    PATCH /api/providers/me  { vehicleType, vehicleNumber, vehicleModel }
//   4 Documents  POST /api/providers/me/documents?type=...  (4 files)
//   5 Review     the application waits for the admin (status PENDING)
// A REJECTED provider comes back here: a new document re-opens the
// application (the backend sets it back to PENDING), as for partners.
export default function OnboardingWizard() {
  const { profile, profileUpdated, refreshProfile } = useProvider()
  if (!profile) {
    return (
      <div className={shared.page} aria-busy="true">
        <PageHeader title="Become a Hamraah provider" />
        <div className="card p-4">
          <SkeletonText lines={8} />
        </div>
      </div>
    )
  }
  return <Wizard profile={profile} profileUpdated={profileUpdated} refreshProfile={refreshProfile} />
}

function Wizard({ profile, profileUpdated, refreshProfile }) {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const toast = useToast()
  const user = useSelector(selectCurrentUser)

  // A new provider starts at step 1; someone coming back (e.g. rejected)
  // starts at the documents, or at the review when nothing is missing
  const [step, setStep] = useState(() => {
    if (!profile.vehicleNumber || !profile.vehicleModel) return 0
    return missingDocuments(profile).length > 0 ? 3 : 4
  })
  const [form, setForm] = useState(() => ({
    name: user?.name ?? '',
    phone: user?.phone ?? '',
    city: user?.city ?? SUPPORTED_CITIES[0],
    services: (profile.services ?? []).map((service) => service.code),
    vehicleType: profile.vehicleType ?? '',
    vehicleNumber: profile.vehicleNumber ?? '',
    vehicleModel: profile.vehicleModel ?? '',
  }))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [options, setOptions] = useState(null)
  const hasPump = profile.partner?.type === 'PETROL_PUMP'
  const status = profile.verificationStatus
  const missing = missingDocuments(profile)

  useEffect(() => {
    const controller = new AbortController()
    serviceTypesApi
      .list(controller.signal)
      .then((list) => setOptions(list.filter((service) => service.isActive !== false)))
      .catch(() => setOptions([]))
    return () => controller.abort()
  }, [])

  const onField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const go = (index) => {
    setErrors({})
    setStep(index)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Check THIS step, save it, then move on
  const next = async (event) => {
    event.preventDefault()
    const { fields } = STEPS[step]
    const found = pick({ ...validateProfile(form), ...validateWorkDetails(form, { hasPump }) }, fields)
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSaving(true)
    try {
      if (step === 0) {
        const body = { name: form.name.trim(), phone: normalisePhone(form.phone), city: form.city }
        if (body.name !== user.name || body.phone !== user.phone || body.city !== user.city) {
          const updated = await usersApi.updateMe(body)
          dispatch(userUpdated(updated)) // the top bar shows the new name at once
        }
      } else if (step === 1) {
        profileUpdated(await providerApi.update({ services: form.services }))
      } else if (step === 2) {
        profileUpdated(
          await providerApi.update({
            vehicleType: form.vehicleType,
            vehicleNumber: normalisePlate(form.vehicleNumber),
            vehicleModel: form.vehicleModel.trim(),
          }),
        )
      }
      go(step + 1)
    } catch (error) {
      setErrors(getFieldErrors(error))
      toast.error(getErrorMessage(error), 'Could not save this step') // e.g. 409: phone already used
    } finally {
      setSaving(false)
    }
  }

  // Nothing to send: the application is already PENDING (or was re-opened
  // by a new document). The admin reviews it and the status screen updates.
  const finish = () => {
    refreshProfile()
    if (status === 'APPROVED') {
      navigate('/provider')
      return
    }
    toast.success('The Hamraah team checks your documents, usually within a day.', 'Application sent')
    navigate('/provider')
  }

  const vehicleLabel = PROVIDER_VEHICLE_TYPES.find((type) => type.value === form.vehicleType)?.label ?? '—'
  const serviceNames = (options ?? [])
    .filter((service) => form.services.includes(service.code))
    .map((service) => service.name)

  return (
    <div className={shared.page}>
      <PageHeader
        title={status === 'REJECTED' ? 'Fix and re-submit your application' : 'Become a Hamraah provider'}
        subtitle="Five short steps. Each one is saved as you go."
        actions={<ApprovalBadge status={status} />}
      />

      {status === 'REJECTED' && profile.rejectionReason && (
        <div className="alert alert-danger d-flex gap-2 mb-0" role="alert">
          <i className="bi bi-chat-square-text-fill" aria-hidden="true" />
          <div>
            <strong>The admin said:</strong> {profile.rejectionReason}
            <div className="small">Fix it, then upload the corrected document: that sends your application again.</div>
          </div>
        </div>
      )}

      <ProgressSteps steps={STEPS} current={step} onStepClick={go} label="Onboarding progress" />

      <form className={`card ${shared.section}`} onSubmit={next} noValidate aria-labelledby="wizard-step-title">
        <div className={shared.sectionHeader}>
          <h3 id="wizard-step-title">
            Step {step + 1}: {STEPS[step].label}
          </h3>
        </div>
        <div className={shared.sectionBody}>
          {/* ---------- 1. Personal ---------- */}
          {step === 0 && (
            <div className="row g-3">
              <div className="col-md-6">
                <label htmlFor="onb-name" className="form-label">
                  Full name (as on your CNIC)
                </label>
                <input
                  id="onb-name"
                  autoComplete="name"
                  className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                  value={form.name}
                  onChange={onField('name')}
                  maxLength={100}
                />
                {errors.name && <div className="invalid-feedback">{errors.name}</div>}
              </div>
              <div className="col-md-6">
                <label htmlFor="onb-cnic" className="form-label">
                  CNIC number
                </label>
                <input id="onb-cnic" className="form-control" value={profile.cnicNumber ?? ''} readOnly disabled />
                <div className="form-text">From your registration. Contact support to change it.</div>
              </div>
              <div className="col-md-6">
                <label htmlFor="onb-phone" className="form-label">
                  Mobile number
                </label>
                <input
                  id="onb-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  className={`form-control ${errors.phone ? 'is-invalid' : ''}`}
                  value={form.phone}
                  onChange={onField('phone')}
                  maxLength={14}
                />
                {errors.phone ? (
                  <div className="invalid-feedback">{errors.phone}</div>
                ) : (
                  <div className="form-text">Customers call this number when you are on the way.</div>
                )}
              </div>
              <div className="col-md-6">
                <label htmlFor="onb-city" className="form-label">
                  City you work in
                </label>
                <select
                  id="onb-city"
                  className={`form-select ${errors.city ? 'is-invalid' : ''}`}
                  value={form.city}
                  onChange={onField('city')}
                >
                  {SUPPORTED_CITIES.map((city) => (
                    <option key={city}>{city}</option>
                  ))}
                </select>
                {errors.city && <div className="invalid-feedback">{errors.city}</div>}
              </div>
            </div>
          )}

          {/* ---------- 2. Services ---------- */}
          {step === 1 &&
            (options === null ? (
              <SkeletonText lines={3} />
            ) : (
              <ServicesPicker
                options={options}
                value={form.services}
                onChange={(services) => {
                  setForm((current) => ({ ...current, services }))
                  setErrors((current) => ({ ...current, services: undefined }))
                }}
                error={errors.services}
                hasPump={hasPump}
              />
            ))}

          {/* ---------- 3. Vehicle ---------- */}
          {step === 2 && <VehicleFields form={form} errors={errors} onField={onField} />}

          {/* ---------- 4. Documents ---------- */}
          {step === 3 && (
            <>
              <p className="small text-muted-hm">
                Clear photos or scans, at most {MAX_DOCUMENT_MB} MB each. Each file is uploaded as soon as you choose
                it. Only Hamraah admins see your documents.
              </p>
              <div className={styles.docGrid}>
                {DOCUMENT_SLOTS.map((slot) => (
                  <DocumentSlot
                    key={slot.type}
                    slot={slot}
                    url={profile.documents?.[slot.type]}
                    onUploaded={profileUpdated}
                  />
                ))}
              </div>
            </>
          )}

          {/* ---------- 5. Review ---------- */}
          {step === 4 && (
            <dl className={shared.facts}>
              <div>
                <dt>Name</dt>
                <dd>{user?.name}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{user?.phone}</dd>
              </div>
              <div>
                <dt>Services</dt>
                <dd>{serviceNames.join(', ') || '—'}</dd>
              </div>
              <div>
                <dt>Vehicle</dt>
                <dd>
                  {vehicleLabel} · {profile.vehicleModel ?? '—'} · {profile.vehicleNumber ?? '—'}
                </dd>
              </div>
              <div>
                <dt>Documents</dt>
                <dd>
                  {missing.length === 0
                    ? `All ${DOCUMENT_SLOTS.length} uploaded`
                    : `Missing: ${missing.map((slot) => slot.label).join(', ')}`}
                </dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <ApprovalBadge status={status} />
                </dd>
              </div>
            </dl>
          )}
        </div>

        <div className={`${shared.sectionBody} border-top d-flex flex-wrap justify-content-between gap-2`}>
          {step > 0 ? (
            <button type="button" className="btn btn-outline-secondary" onClick={() => go(step - 1)} disabled={saving}>
              <i className="bi bi-arrow-left me-1" aria-hidden="true" /> Back
            </button>
          ) : (
            <Link to="/provider" className="btn btn-outline-secondary">
              Later
            </Link>
          )}

          {step < 3 && (
            <LoadingButton type="submit" variant="primary" loading={saving} loadingText="Saving…">
              Save and continue <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
            </LoadingButton>
          )}
          {step === 3 && (
            <button type="button" className="btn btn-primary" disabled={missing.length > 0} onClick={() => go(4)}>
              {missing.length > 0 ? `${missing.length} left to upload` : 'Continue'}{' '}
              <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
            </button>
          )}
          {step === 4 && (
            <div className="d-flex flex-column align-items-end gap-1">
              <button
                type="button"
                className="btn btn-primary"
                disabled={missing.length > 0 || status === 'REJECTED'}
                onClick={finish}
              >
                <i className="bi bi-send-check me-1" aria-hidden="true" />
                {status === 'APPROVED' ? 'Go to my dashboard' : 'Submit for approval'}
              </button>
              {status === 'REJECTED' && (
                <span className="small text-danger">Upload a corrected document (step 4) to re-submit.</span>
              )}
            </div>
          )}
        </div>
      </form>
    </div>
  )
}
