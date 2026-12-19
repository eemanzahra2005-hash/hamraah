// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { PasswordInput } from '../../components/PasswordInput/PasswordInput'
import { clearAuthError, login, selectAuth } from '../../features/auth/authSlice'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useToast } from '../../hooks/useToast'
import { AuthLayout } from '../../layouts/AuthLayout'
import { validateLogin } from '../../utils/validators'
import styles from './Auth.module.scss'

// Seeded demo users (backend/data/*.json), all with the password Demo@123.
// Shown only in development (import.meta.env.DEV), never in a production build.
const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@hamraah.pk', icon: 'bi-shield-lock-fill' },
  { label: 'Customer', email: 'ayesha@hamraah.pk', icon: 'bi-person-fill' },
  { label: 'Provider', email: 'usman@hamraah.pk', icon: 'bi-tools' },
  { label: 'Partner', email: 'tariq@hamraah.pk', icon: 'bi-shop' },
]

// Login page. A CONTROLLED form: the inputs show React state and every key
// press goes through onChange -> setForm. Validation runs on every render;
// errors are only SHOWN once a field was left (touched) or after submit.
// After a successful login, GuestRoute redirects by role.
export default function Login() {
  const dispatch = useDispatch()
  const toast = useToast()
  const { status, error, notice } = useSelector(selectAuth)
  useDocumentTitle('Log in')
  const [form, setForm] = useState({ email: '', password: '' })
  const [touched, setTouched] = useState({})
  const [submitted, setSubmitted] = useState(false)

  const loading = status === 'loading'
  const errors = validateLogin(form)
  const showError = (field) => (submitted || touched[field]) && errors[field]

  // Leaving the page clears an old error, so it is not shown next time
  useEffect(() => () => dispatch(clearAuthError()), [dispatch])

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  const handleBlur = (event) => setTouched((current) => ({ ...current, [event.target.name]: true }))

  const handleSubmit = async (event) => {
    event.preventDefault() // stop the browser's own page reload
    setSubmitted(true)
    if (Object.keys(errors).length > 0) return

    const result = await dispatch(login({ email: form.email.trim(), password: form.password }))
    // .match() tells which action came back: fulfilled or rejected
    if (login.fulfilled.match(result)) {
      toast.success(`Welcome back, ${result.payload.name.split(' ')[0]}!`, 'Signed in')
    }
  }

  const fillDemo = (email) => {
    setForm({ email, password: 'Demo@123' })
    setTouched({})
    setSubmitted(false)
  }

  // 429 = too many attempts (5 per minute): a calmer yellow warning
  const tooMany = error?.status === 429

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to request help, manage jobs or run your business.">
      {notice && !error && (
        <div className={`alert alert-info ${styles.alert}`} role="status">
          <i className="bi bi-info-circle-fill" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className={`alert ${tooMany ? 'alert-warning' : 'alert-danger'} ${styles.alert}`} role="alert">
          <i className={`bi ${tooMany ? 'bi-hourglass-split' : 'bi-exclamation-octagon-fill'}`} aria-hidden="true" />
          <span>{error.message}</span>
        </div>
      )}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor="email" className="form-label">
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className={`form-control ${showError('email') ? 'is-invalid' : ''}`}
            value={form.email}
            onChange={handleChange}
            onBlur={handleBlur}
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(showError('email')) || undefined}
            aria-describedby="email-error"
            disabled={loading}
            autoFocus
          />
          {showError('email') && (
            <div id="email-error" className="invalid-feedback d-block">
              {errors.email}
            </div>
          )}
        </div>

        <div>
          <div className={styles.labelRow}>
            <label htmlFor="password" className="form-label">
              Password
            </label>
          </div>
          <PasswordInput
            id="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            onBlur={handleBlur}
            invalid={Boolean(showError('password'))}
            autoComplete="current-password"
            placeholder="Your password"
            describedBy="password-error"
            disabled={loading}
          />
          {showError('password') && (
            <div id="password-error" className="invalid-feedback d-block">
              {errors.password}
            </div>
          )}
        </div>

        <LoadingButton type="submit" className={`btn-lg ${styles.submit}`} loading={loading} loadingText="Signing in…">
          Log in <i className="bi bi-arrow-right" aria-hidden="true" />
        </LoadingButton>
      </form>

      <p className={styles.switch}>
        New to Hamraah? <Link to="/register">Create an account</Link>
      </p>

      {import.meta.env.DEV && (
        <div className={styles.demo}>
          <div className={styles.demoTitle}>
            <i className="bi bi-person-badge" aria-hidden="true" /> Demo accounts · password Demo@123
          </div>
          <div className={styles.demoGrid}>
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                className={styles.demoButton}
                onClick={() => fillDemo(account.email)}
                disabled={loading}
              >
                <i className={`bi ${account.icon}`} aria-hidden="true" />
                {account.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </AuthLayout>
  )
}
