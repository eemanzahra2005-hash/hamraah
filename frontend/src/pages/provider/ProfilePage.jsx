// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { getErrorMessage, getFieldErrors } from '../../api/errors'
import { providerApi } from '../../api/providerApi'
import { serviceTypesApi } from '../../api/serviceTypesApi'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Reveal } from '../../components/Reveal/Reveal'
import { SkeletonText } from '../../components/Skeleton/Skeleton'
import { DOCUMENT_SLOTS } from '../../config/providerDocuments'
import { selectCurrentUser } from '../../features/auth/authSlice'
import { useProvider } from '../../hooks/useProvider'
import { useToast } from '../../hooks/useToast'
import { humanize, initials } from '../../utils/format'
import { normalisePlate, validateWorkDetails } from '../../utils/validators'
import shared from '../customer/Customer.module.scss'
import { ApprovalStatus } from './ApprovalStatus'
import { DocumentSlot } from './DocumentSlot'
import styles from './Provider.module.scss'
import { ServicesPicker, VehicleFields } from './WorkDetails'

// The form's values from my profile (GET /api/providers/me)
const formFrom = (profile) => ({
  services: (profile?.services ?? []).map((service) => service.code),
  vehicleType: profile?.vehicleType ?? '',
  vehicleNumber: profile?.vehicleNumber ?? '',
  vehicleModel: profile?.vehicleModel ?? '',
})

// /provider/profile: my approval status, services + vehicle
// (PATCH /api/providers/me) and my documents (re-upload one at a time).
// Name, phone, city and password are on /provider/account (the same
// page every role uses: PATCH /api/users/me).
// UI animations: the cards lift on hover / tap, a gradient border runs
// around them and their icon bounces (hm-card-hover, _motion.scss).
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export default function ProfilePage() {
  const { profile, profileUpdated } = useProvider()

  if (!profile) {
    return (
      <div className={shared.page} aria-busy="true">
        <PageHeader title="My profile" />
        <div className="card p-4">
          <SkeletonText lines={6} />
        </div>
      </div>
    )
  }
  // The form starts from the loaded profile; after saving, the new profile
  // from the server becomes the "original" (so "Save" turns grey again)
  return <ProfileForm profile={profile} profileUpdated={profileUpdated} />
}

function ProfileForm({ profile, profileUpdated }) {
  const toast = useToast()
  const user = useSelector(selectCurrentUser)
  const [options, setOptions] = useState([])
  const [form, setForm] = useState(() => formFrom(profile))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const hasPump = profile.partner?.type === 'PETROL_PUMP'

  useEffect(() => {
    const controller = new AbortController()
    serviceTypesApi
      .list(controller.signal)
      .then((list) => setOptions(list.filter((service) => service.isActive !== false)))
      .catch(() => {}) // the boxes stay empty; saving still works for the vehicle
    return () => controller.abort()
  }, [])

  const original = formFrom(profile)
  const changed = JSON.stringify(form) !== JSON.stringify(original)

  const onField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const save = async (event) => {
    event.preventDefault()
    const found = validateWorkDetails(form, { hasPump })
    setErrors(found)
    if (Object.keys(found).length > 0) return
    setSaving(true)
    try {
      const updated = await providerApi.update({
        services: form.services,
        vehicleType: form.vehicleType,
        vehicleNumber: normalisePlate(form.vehicleNumber),
        vehicleModel: form.vehicleModel.trim(),
      })
      profileUpdated(updated)
      toast.success('Your services and vehicle were saved.', 'Profile updated')
    } catch (error) {
      setErrors(getFieldErrors(error))
      toast.error(getErrorMessage(error), 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={shared.page}>
      <PageHeader
        title="My profile"
        subtitle="Your services, vehicle and documents. Customers see your name, vehicle and rating."
        actions={
          <Link to="/provider/account" className="btn btn-outline-primary">
            <i className="bi bi-person-gear me-1" aria-hidden="true" /> Name, phone & password
          </Link>
        }
      />

      <ApprovalStatus compact />

      <Reveal className="row g-3" stagger>
        <div className="col-lg-4">
          <section className={`card h-100 hm-card-hover ${styles.idCard}`} aria-label="Me">
            <span className={shared.profileAvatar} aria-hidden="true">
              {initials(user?.name)}
            </span>
            <h2 className="h5 mb-0 mt-2">{user?.name}</h2>
            <span className="small text-muted-hm">{user?.phone}</span>
            <dl className={`${shared.facts} mt-3 text-start w-100`}>
              <div>
                <dt>City</dt>
                <dd>{humanize(user?.city ?? '')}</dd>
              </div>
              <div>
                <dt>CNIC</dt>
                <dd>{profile.cnicNumber ?? '—'}</dd>
              </div>
              <div>
                <dt>Works for</dt>
                <dd>{profile.partner ? profile.partner.businessName : 'Independent'}</dd>
              </div>
              <div>
                <dt>Rating</dt>
                <dd>
                  {Number(profile.ratingCount) > 0
                    ? `${Number(profile.ratingAvg).toFixed(1)}★ (${profile.ratingCount})`
                    : 'No reviews yet'}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        <div className="col-lg-8">
          <form className={`card ${shared.section}`} onSubmit={save} noValidate aria-label="Services and vehicle">
            <div className={shared.sectionHeader}>
              <h3>
                <i className="bi bi-tools me-2 text-primary" aria-hidden="true" />
                Services and vehicle
              </h3>
            </div>
            <div className={`${shared.sectionBody} d-flex flex-column gap-4`}>
              {options.length === 0 ? (
                <SkeletonText lines={2} />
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
              )}
              <VehicleFields form={form} errors={errors} onField={onField} />
              <div className="d-flex flex-wrap gap-2 justify-content-end">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  disabled={!changed || saving}
                  onClick={() => {
                    setForm(original)
                    setErrors({})
                  }}
                >
                  Undo changes
                </button>
                <LoadingButton type="submit" variant="primary" loading={saving} disabled={!changed}>
                  Save changes
                </LoadingButton>
              </div>
            </div>
          </form>
        </div>
      </Reveal>

      <section className={`card ${shared.section}`} aria-label="Documents">
        <div className={shared.sectionHeader}>
          <h3>
            <i className="bi bi-folder2-open me-2 text-primary" aria-hidden="true" />
            Documents
          </h3>
          <span className="small text-muted-hm">
            {DOCUMENT_SLOTS.filter((slot) => profile.documents?.[slot.type]).length} of {DOCUMENT_SLOTS.length} uploaded
          </span>
        </div>
        <div className={shared.sectionBody}>
          {profile.verificationStatus === 'REJECTED' && (
            <p className="small text-danger">
              Uploading a new document sends your application back to the admin (status: pending).
            </p>
          )}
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
        </div>
      </section>
    </div>
  )
}
