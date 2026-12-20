// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useId } from 'react'
import { useFlipIndicator } from '../../hooks/useFlipIndicator'
import { formatNumber } from '../../utils/format'
import { PAGE_SIZES, pageList } from '../../utils/pagination'
import styles from './Pagination.module.scss'

// Day 11, upgraded in the UI round "professional tables":
//   Showing 21–40 of 74 requests     Rows [20 v]   ‹ 1 2 [3] 4 ›
// meta = the backend's { page, limit, total, totalPages } (Paginated<T>).
// - The numbers: the page buttons around the current one, the first and
//   the last, and "…" for the gaps (pageList below).
// - The blue square slides to the new page (useFlipIndicator, FLIP).
// - Rows per page (optional: only when onPageSize is given).
// - aria-current="page" marks the current page for screen readers; the
//   "Showing" line is a live region, so the new range is announced.
// Nothing is drawn for an empty list.
export function Pagination({
  meta,
  page,
  onPage,
  disabled = false,
  noun = 'rows',
  pageSize,
  onPageSize,
  pageSizes = PAGE_SIZES,
}) {
  const id = useId()
  const current = meta?.page ?? page
  const ref = useFlipIndicator(current, '[aria-current="page"]')
  if (!meta || meta.total === 0) return null

  const first = (meta.page - 1) * meta.limit + 1
  const last = Math.min(meta.total, meta.page * meta.limit)
  const pages = pageList(meta.page, meta.totalPages)

  return (
    <nav className={styles.bar} aria-label={`Pages of ${noun}`}>
      <p className={styles.summary} aria-live="polite">
        Showing{' '}
        <strong>
          {formatNumber(first)}–{formatNumber(last)}
        </strong>{' '}
        of <strong>{formatNumber(meta.total)}</strong> {noun}
      </p>

      <div className={styles.controls}>
        {onPageSize && (
          <div className={styles.size}>
            <label htmlFor={`${id}-size`}>Rows</label>
            <select
              id={`${id}-size`}
              className="form-select form-select-sm"
              value={pageSize ?? meta.limit}
              onChange={(event) => onPageSize(Number(event.target.value))}
              disabled={disabled}
            >
              {pageSizes.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
        )}

        {meta.totalPages > 1 && (
          <div ref={ref} className={styles.pages}>
            <span className={styles.indicator} data-indicator aria-hidden="true" />
            <button
              type="button"
              className={styles.arrow}
              disabled={current <= 1 || disabled}
              onClick={() => onPage(current - 1)}
              aria-label="Previous page"
            >
              <i className="bi bi-chevron-left" aria-hidden="true" />
            </button>
            {pages.map((item, index) =>
              item === '…' ? (
                <span key={`gap-${index}`} className={styles.gap} aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  className={`${styles.page} ${item === current ? styles.current : ''} ${
                    Math.abs(item - current) > 1 && item !== 1 && item !== meta.totalPages ? styles.far : ''
                  }`}
                  aria-current={item === current ? 'page' : undefined}
                  aria-label={`Page ${item}`}
                  disabled={disabled && item !== current}
                  onClick={() => item !== current && onPage(item)}
                >
                  {item}
                </button>
              ),
            )}
            <button
              type="button"
              className={styles.arrow}
              disabled={current >= meta.totalPages || disabled}
              onClick={() => onPage(current + 1)}
              aria-label="Next page"
            >
              <i className="bi bi-chevron-right" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </nav>
  )
}
