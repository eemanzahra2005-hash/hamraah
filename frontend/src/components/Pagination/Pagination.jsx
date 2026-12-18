// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// Day 11: "Page 2 of 5 · 43 users  [Previous] [Next]" under a paginated
// list. meta = the backend's { page, totalPages, total } (Paginated<T>).
// Hidden when everything fits on one page.
export function Pagination({ meta, page, onPage, disabled = false, noun = 'rows' }) {
  if (!meta || meta.totalPages <= 1) return null
  return (
    <nav className="d-flex flex-wrap align-items-center justify-content-between gap-2" aria-label="Pages">
      <span className="small text-muted-hm">
        Page {meta.page} of {meta.totalPages} · {meta.total} {noun}
      </span>
      <div className="btn-group">
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          disabled={page <= 1 || disabled}
          onClick={() => onPage(page - 1)}
        >
          <i className="bi bi-chevron-left" aria-hidden="true" /> Previous
        </button>
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          disabled={page >= meta.totalPages || disabled}
          onClick={() => onPage(page + 1)}
        >
          Next <i className="bi bi-chevron-right" aria-hidden="true" />
        </button>
      </div>
    </nav>
  )
}
