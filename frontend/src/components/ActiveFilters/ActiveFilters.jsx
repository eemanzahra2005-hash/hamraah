// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import styles from './ActiveFilters.module.scss'

// UI round "professional tables": the filters in use, as removable chips,
//   Filters:  [Status: Completed ×] [Service: Fuel ×] [Last 7 days ×]  Clear all
// so the user always sees WHY the list is short, and can undo one filter
// without hunting for the control that set it.
// items: [{ key, label, onRemove }]. Nothing is drawn when no filter is on.
// Each × button says what it removes ("Remove filter Status: Completed")
// for screen readers; the region is announced when chips come or go.
export function ActiveFilters({ items, onClearAll }) {
  if (items.length === 0) return null
  return (
    <div className={styles.bar} aria-live="polite">
      <span className={styles.title}>
        <i className="bi bi-funnel" aria-hidden="true" /> Filters
      </span>
      <ul className={styles.list} aria-label="Active filters">
        {items.map((item) => (
          <li key={item.key} className={styles.chip}>
            <span className={styles.label}>{item.label}</span>
            <button
              type="button"
              className={styles.remove}
              onClick={item.onRemove}
              aria-label={`Remove filter ${item.label}`}
            >
              <i className="bi bi-x-lg" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {items.length > 1 && (
        <button type="button" className={`btn btn-link btn-sm ${styles.clear}`} onClick={onClearAll}>
          Clear all
        </button>
      )}
    </div>
  )
}
