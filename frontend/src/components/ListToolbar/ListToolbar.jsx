// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import styles from './ListToolbar.module.scss'

// UI round "professional tables": the filter card above every table.
//   row 1  search box · date presets · selects     (children of <ListToolbar>)
//   row 2  status chips with live counts           (<ListToolbarRow>)
//   row 3  active filters as removable chips       (<ActiveFilters>)
// It is a <search> landmark (role="search"), so screen-reader users can jump
// straight to the filters.
export function ListToolbar({ label = 'Filters', children }) {
  return (
    <div className={styles.toolbar} role="search" aria-label={label}>
      {children}
    </div>
  )
}

export function ListToolbarRow({ children, scroll = false }) {
  return <div className={`${styles.row} ${scroll ? styles.scroll : ''}`}>{children}</div>
}

// The search input with its magnifier and a × that empties it. type="search"
// lets Esc clear it in most browsers too; the visible placeholder is a hint,
// the <label> (visually hidden) is its name.
export function SearchBox({ id, label, value, onChange, placeholder }) {
  return (
    <div className={styles.search}>
      <i className={`bi bi-search ${styles.searchIcon}`} aria-hidden="true" />
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <input
        id={id}
        type="search"
        className={`form-control ${styles.searchInput}`}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={60}
        autoComplete="off"
      />
      {value && (
        <button type="button" className={styles.clear} onClick={() => onChange('')} aria-label="Clear search">
          <i className="bi bi-x-circle-fill" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
