// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import styles from './PasswordInput.module.scss'

// Password field with a show / hide (eye) button. A controlled input: the
// parent owns the value and gets every change through onChange.
// `invalid` adds Bootstrap's red border; the message is shown by the parent.
export function PasswordInput({
  id,
  name,
  value,
  onChange,
  onBlur,
  invalid,
  autoComplete,
  placeholder,
  describedBy,
  disabled,
}) {
  const [visible, setVisible] = useState(false)

  return (
    <div className={styles.wrap}>
      <input
        id={id}
        name={name}
        type={visible ? 'text' : 'password'}
        className={`form-control ${styles.input} ${invalid ? 'is-invalid' : ''}`}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        autoComplete={autoComplete}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        disabled={disabled}
      />
      <button
        type="button"
        className={styles.eye}
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        disabled={disabled}
      >
        <i className={`bi ${visible ? 'bi-eye-slash' : 'bi-eye'}`} aria-hidden="true" />
      </button>
    </div>
  )
}
