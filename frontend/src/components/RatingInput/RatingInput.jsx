// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useId, useState } from 'react'
import styles from './RatingInput.module.scss'

const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent']

// 1-5 stars. Built from real radio buttons (visually hidden), so it works
// with the keyboard (arrow keys) and screen readers, not only the mouse.
// The backend accepts whole stars only (@IsInt, @Min(1), @Max(5)).
export function RatingInput({ value, onChange, disabled = false }) {
  const name = useId()
  const [hover, setHover] = useState(0)
  const shown = hover || value

  return (
    <fieldset className={styles.wrap} disabled={disabled}>
      <legend className="form-label mb-1">Your rating</legend>
      <div className={styles.stars} onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((star) => (
          <label key={star} className={styles.star} onMouseEnter={() => setHover(star)}>
            <input
              type="radio"
              name={name}
              value={star}
              checked={value === star}
              onChange={() => onChange(star)}
              className="visually-hidden"
            />
            <i className={`bi ${star <= shown ? 'bi-star-fill' : 'bi-star'}`} aria-hidden="true" />
            <span className="visually-hidden">
              {star} star{star > 1 ? 's' : ''}
            </span>
          </label>
        ))}
        <span className={styles.word} aria-live="polite">
          {WORDS[shown]}
        </span>
      </div>
    </fieldset>
  )
}

// Read-only stars for a rating such as 4.6 (rounded to the nearest half)
export function Stars({ value = 0, count }) {
  const rounded = Math.round(Number(value) * 2) / 2
  return (
    <span className={styles.readonly} title={`${Number(value).toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <i
          key={star}
          className={`bi ${rounded >= star ? 'bi-star-fill' : rounded >= star - 0.5 ? 'bi-star-half' : 'bi-star'}`}
          aria-hidden="true"
        />
      ))}
      <span className={styles.value}>
        {Number(value).toFixed(1)}
        {count !== undefined && <span className="text-muted-hm"> ({count})</span>}
      </span>
    </span>
  )
}
