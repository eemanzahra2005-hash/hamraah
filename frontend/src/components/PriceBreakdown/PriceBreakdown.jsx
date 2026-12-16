// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { formatPKR } from '../../utils/format'
import styles from './PriceBreakdown.module.scss'

// The price lines built by the backend's PRICING_STRATEGY
// (base fee, distance, delivery fee, fuel, night surcharge, towing).
// breakdown = [{ code, label, quantity?, unitPrice?, amount }]
// The frontend never calculates a price: it only shows the server's lines.
export function PriceBreakdown({ breakdown = [], total, totalLabel = 'Total', note }) {
  if (!breakdown?.length) return <p className="text-muted-hm small mb-0">The price is set when a provider is found.</p>

  return (
    <div className={styles.wrap}>
      <dl className={styles.lines}>
        {breakdown.map((line) => (
          <div key={`${line.code}-${line.label}`} className={styles.line}>
            <dt>
              {line.label}
              {line.quantity !== undefined && line.unitPrice !== undefined && (
                <span className={styles.qty}>
                  {line.quantity} × {formatPKR(line.unitPrice)}
                </span>
              )}
            </dt>
            <dd>{formatPKR(line.amount)}</dd>
          </div>
        ))}
        <div className={`${styles.line} ${styles.total}`}>
          <dt>{totalLabel}</dt>
          <dd>{formatPKR(total)}</dd>
        </div>
      </dl>
      {note && <p className={styles.note}>{note}</p>}
    </div>
  )
}
