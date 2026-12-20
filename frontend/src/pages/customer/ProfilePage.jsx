// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { authApi } from '../../api/authApi'
import { getErrorMessage, getFieldErrors } from '../../api/errors'
import { tokenStorage } from '../../api/tokenStorage'
import { usersApi } from '../../api/usersApi'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { PasswordInput } from '../../components/PasswordInput/PasswordInput'
import { Reveal } from '../../components/Reveal/Reveal'
import { selectCurrentUser, userUpdated } from '../../features/auth/authSlice'
import { useToast } from '../../hooks/useToast'
import { formatDateTime, humanize, initials } from '../../utils/format'
import {
  SUPPORTED_CITIES,
  normalisePhone,
  passwordChecks,
  validatePasswordChange,
  validateProfile,
} from '../../utils/validators'
import styles from './Customer.module.scss'

const emptyPasswords = { oldPassword: '', newPassword: '', confirmPassword: '' }

// /customer/profile: PATCH /api/users/me { name, phone, city } and
// PATCH /api/users/me/password { oldPassword, newPassword }.
// Two separate controlled forms, each with its own errors and button.
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export default function ProfilePage() {
  const dispatch = useDispatch()
  const toast = useToast()
  const user = useSelector(selectCurrentUser)

  const [form, setForm] = useState({ name: user.name, phone: user.phone, city: user.city })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const [passwords, setPasswords] = useState(emptyPasswords)
  const [passwordErrors, setPasswordErrors] = useState({})
  const [changing, setChanging] = useState(false)

  const changed = form.name.trim() !== user.name || normalisePhone(form.phone) !== user.phone || form.city !== user.city

  const editField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }
  const editPassword = (field) => (event) => {
    setPasswords((current) => ({ ...current, [field]: event.target.value }))
    setPasswordErrors((current) => ({ ...current, [field]: undefined }))
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    const found = validateProfile(form)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    setSaving(true)
    try {
      const updated = await usersApi.updateMe({
        name: form.name.trim(),
        phone: normalisePhone(form.phone),
        city: form.city,
      })
      dispatch(userUpdated(updated)) // the topbar and greeting change at once
      setForm({ name: updated.name, phone: updated.phone, city: updated.city })
      toast.success('Your profile was saved.')
    } catch (error) {
      setErrors(getFieldErrors(error))
      toast.error(getErrorMessage(error)) // e.g. 409: phone already used
    } finally {
      setSaving(false)
    }
  }

  // The backend clears the refresh token when the password changes (every
  // device must log in again). This tab logs in again by itself with the new
  // password, so the user is not thrown out 15 minutes later.
  const changePassword = async (event) => {
    event.preventDefault()
    const found = validatePasswordChange(passwords)
    setPasswordErrors(found)
    if (Object.keys(found).length > 0) return
    setChanging(true)
    try {
      const result = await usersApi.changePassword({
        oldPassword: passwords.oldPassword,
        newPassword: passwords.newPassword,
      })
      const session = await authApi.login({ email: user.email, password: passwords.newPassword })
      tokenStorage.save(session)
      setPasswords(emptyPasswords)
      toast.success(result.message, 'Password changed')
    } catch (error) {
      const message = getErrorMessage(error)
      if (/old password/i.test(message)) setPasswordErrors({ oldPassword: message })
      toast.error(message)
    } finally {
      setChanging(false)
    }
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title={user.role === 'PROVIDER' ? 'Account & password' : 'My profile'}
        subtitle={
          // Day 10: providers use this page too (/provider/account)
          user.role === 'PROVIDER'
            ? 'Keep your phone number right: customers call it while you are on the way.'
            : 'Keep your phone number right: providers call it when they arrive.'
        }
      />

      <Reveal className="row g-3" stagger>
        <div className="col-lg-4">
          <section className={`card ${styles.section} h-100`}>
            <div className={`${styles.sectionBody} text-center`}>
              <span className={styles.profileAvatar} aria-hidden="true">
                {initials(user.name)}
              </span>
              <h3 className="h5 mt-3 mb-0">{user.name}</h3>
              <p className="text-muted-hm small mb-3">{user.email}</p>
              <dl className={styles.facts}>
                <div>
                  <dt>Account</dt>
                  <dd>{humanize(user.role)}</dd>
                </div>
                <div>
                  <dt>City</dt>
                  <dd>{user.city}</dd>
                </div>
                {user.createdAt && (
                  <div>
                    <dt>Member since</dt>
                    <dd>{formatDateTime(user.createdAt)}</dd>
                  </div>
                )}
              </dl>
            </div>
          </section>
        </div>

        <div className="col-lg-8 d-flex flex-column gap-3">
          <section className={`card ${styles.section}`}>
            <div className={styles.sectionHeader}>
              <h3>Personal details</h3>
            </div>
            <form noValidate onSubmit={saveProfile} className={`${styles.sectionBody} row g-3`}>
              <div className="col-md-6">
                <label htmlFor="profile-name" className="form-label">
                  Full name
                </label>
                <input
                  id="profile-name"
                  autoComplete="name"
                  className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                  value={form.name}
                  onChange={editField('name')}
                  maxLength={100}
                />
                {errors.name && <div className="invalid-feedback">{errors.name}</div>}
              </div>
              <div className="col-md-6">
                <label htmlFor="profile-email" className="form-label">
                  Email
                </label>
                <input id="profile-email" className="form-control" value={user.email} disabled readOnly />
                <div className="form-text">The email is your login and cannot be changed.</div>
              </div>
              <div className="col-md-6">
                <label htmlFor="profile-phone" className="form-label">
                  Mobile number
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  className={`form-control ${errors.phone ? 'is-invalid' : ''}`}
                  value={form.phone}
                  onChange={editField('phone')}
                  maxLength={14}
                />
                {errors.phone && <div className="invalid-feedback">{errors.phone}</div>}
              </div>
              <div className="col-md-6">
                <label htmlFor="profile-city" className="form-label">
                  City
                </label>
                <select
                  id="profile-city"
                  className={`form-select ${errors.city ? 'is-invalid' : ''}`}
                  value={form.city}
                  onChange={editField('city')}
                >
                  {SUPPORTED_CITIES.map((city) => (
                    <option key={city}>{city}</option>
                  ))}
                </select>
                {errors.city && <div className="invalid-feedback">{errors.city}</div>}
              </div>
              <div className="col-12 d-flex justify-content-end">
                <LoadingButton type="submit" loading={saving} loadingText="Saving…" disabled={!changed}>
                  Save changes
                </LoadingButton>
              </div>
            </form>
          </section>

          <section className={`card ${styles.section}`}>
            <div className={styles.sectionHeader}>
              <h3>Change password</h3>
            </div>
            <form noValidate onSubmit={changePassword} className={`${styles.sectionBody} row g-3`}>
              <div className="col-12">
                <label htmlFor="old-password" className="form-label">
                  Current password
                </label>
                <PasswordInput
                  id="old-password"
                  name="oldPassword"
                  autoComplete="current-password"
                  value={passwords.oldPassword}
                  onChange={editPassword('oldPassword')}
                  invalid={Boolean(passwordErrors.oldPassword)}
                  describedBy="old-password-error"
                />
                {passwordErrors.oldPassword && (
                  <div id="old-password-error" className="invalid-feedback d-block">
                    {passwordErrors.oldPassword}
                  </div>
                )}
              </div>
              <div className="col-md-6">
                <label htmlFor="new-password" className="form-label">
                  New password
                </label>
                <PasswordInput
                  id="new-password"
                  name="newPassword"
                  autoComplete="new-password"
                  value={passwords.newPassword}
                  onChange={editPassword('newPassword')}
                  invalid={Boolean(passwordErrors.newPassword)}
                  describedBy="new-password-help"
                />
                <div
                  id="new-password-help"
                  className={passwordErrors.newPassword ? 'invalid-feedback d-block' : 'form-text'}
                >
                  {passwordErrors.newPassword ??
                    passwordChecks(passwords.newPassword)
                      .map((check) => `${check.ok ? '✓' : '•'} ${check.label}`)
                      .join('  ')}
                </div>
              </div>
              <div className="col-md-6">
                <label htmlFor="confirm-password" className="form-label">
                  Repeat new password
                </label>
                <PasswordInput
                  id="confirm-password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  value={passwords.confirmPassword}
                  onChange={editPassword('confirmPassword')}
                  invalid={Boolean(passwordErrors.confirmPassword)}
                  describedBy="confirm-password-error"
                />
                {passwordErrors.confirmPassword && (
                  <div id="confirm-password-error" className="invalid-feedback d-block">
                    {passwordErrors.confirmPassword}
                  </div>
                )}
              </div>
              <div className="col-12 d-flex justify-content-end">
                <LoadingButton type="submit" loading={changing} loadingText="Changing…">
                  Change password
                </LoadingButton>
              </div>
            </form>
          </section>
        </div>
      </Reveal>
    </div>
  )
}
