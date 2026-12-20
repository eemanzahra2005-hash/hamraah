// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { Skeleton } from '../Skeleton/Skeleton'
import styles from './DataTable.module.scss'

export const PHONE_QUERY = '(max-width: 767.98px)'
const INTERACTIVE = 'a, button, input, select, textarea, label, summary, [role="button"]'
const HIDE_BELOW = { md: 'd-none d-md-table-cell', lg: 'd-none d-lg-table-cell', xl: 'd-none d-xl-table-cell' }

// UI round "professional tables": the ONE table every list page uses
// (requests, users, approvals, reviews, fuel receipts, SOS, jobs).
//
//   <DataTable caption="Requests" columns={[...]} rows={rows}
//     sort="createdAt" order="desc" onSort={(key, order) => ...}
//     onOpen={(row) => open(row.id)} selectedId={id} freshIds={fresh}
//     loading={!shown} busy={list.loading} bodyKey={key} empty={<EmptyState/>} />
//
// A column: { key, label, render(row), sort?, sortFirst?, align?, hideBelow?,
//             skeleton?: 'media' | 'text' | 'badge', card?: 'title' | 'aside' | false,
//             grow? (default: the first column), hideLabel? }
//
// What it does, and why:
//  - a REAL <table> (screen readers announce "row 3 of 20, column Status"),
//    with a visually hidden <caption> naming it
//  - STICKY header: the <th> cells stick under the topbar while the page
//    scrolls. The frame uses overflow: clip (not hidden or auto), because a
//    scrolling box would become the sticky element's container and the
//    header would never stick to the window.
//  - SORTABLE columns: the header is a <button>; aria-sort on the <th> tells
//    screen readers the order; the arrow turns (transform) for asc/desc
//  - ROW CLICK: the whole row opens the details drawer for the mouse; the
//    link in the first cell (<RowLink>) is the keyboard / screen-reader way
//    in, and a middle- or Ctrl-click on it opens the drawer in a new tab.
//    Clicks on buttons/links inside the row, or while selecting text to
//    copy, do not open it.
//  - LOADING: the first time, shimmer skeleton rows the height of real rows
//    (nothing jumps when the data arrives). When the filters or page change,
//    the old rows stay; after 180 ms (a slow answer) their cells fade into
//    shimmer bars IN PLACE (CSS animation-delay, no timer in React).
//  - NEW PAGE: the <tbody> has key={bodyKey}, so a new page/filter mounts
//    fresh rows that fade and slide in one after another (stagger). A live
//    refresh keeps the same key: only the NEW rows (freshIds) slide in at
//    the top with a short blue flash.
//  - PHONES (< 768 px): the same rows as CARDS (a wide table does not fit),
//    with a "Sort by" menu instead of the header buttons.
export function DataTable({
  caption,
  columns,
  rows,
  rowKey = (row) => row.id,
  sort,
  order = 'desc',
  onSort,
  onOpen,
  openLabel,
  selectedId,
  freshIds,
  loading = false,
  busy = false,
  bodyKey,
  empty,
  skeletonRows = 8,
}) {
  const phone = useMediaQuery(PHONE_QUERY)
  // The sort is announced only after the user changed it (not on load)
  const [announce, setAnnounce] = useState(false)

  const sortBy = (column, nextOrder) => {
    setAnnounce(true)
    onSort?.(column.sort, nextOrder ?? (sort === column.sort ? flip(order) : (column.sortFirst ?? 'asc')))
  }
  const sortedColumn = columns.find((column) => column.sort && column.sort === sort)
  const message = sortedColumn ? `Sorted by ${sortedColumn.label}, ${order === 'asc' ? 'ascending' : 'descending'}` : ''

  // A click anywhere on the row (not on a control inside it) opens it
  const onRowClick = (event, row) => {
    if (!onOpen || event.defaultPrevented) return
    if (event.target.closest(INTERACTIVE)) return
    if (window.getSelection?.()?.toString()) return // the user is selecting text to copy
    onOpen(row)
  }

  const showEmpty = !loading && rows.length === 0

  return (
    <div className={styles.frame} aria-busy={loading || busy}>
      <p className="visually-hidden" aria-live="polite">
        {announce ? message : ''}
      </p>
      {showEmpty ? (
        <div className={styles.empty}>{empty}</div>
      ) : phone ? (
        <CardList
          columns={columns}
          rows={rows}
          rowKey={rowKey}
          sort={sort}
          order={order}
          onSort={onSort ? sortBy : null}
          onRowClick={onRowClick}
          selectedId={selectedId}
          freshIds={freshIds}
          loading={loading}
          busy={busy}
          bodyKey={bodyKey}
          skeletonRows={skeletonRows}
          caption={caption}
        />
      ) : (
        <table className={styles.table}>
          <caption className="visually-hidden">
            {caption}
            {openLabel ? `. ${openLabel}` : ''}
          </caption>
          <thead>
            <tr>
              {columns.map((column, columnIndex) => {
                const active = Boolean(column.sort) && column.sort === sort
                return (
                  <th
                    key={column.key}
                    scope="col"
                    className={cellClass(column, columnIndex)}
                    style={column.width ? { width: column.width } : undefined}
                    aria-sort={active ? (order === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    {column.sort && onSort ? (
                      <button
                        type="button"
                        className={styles.sortButton}
                        data-active={active || undefined}
                        data-order={active ? order : undefined}
                        onClick={() => sortBy(column)}
                      >
                        {column.label}
                        <i className={`bi bi-arrow-up ${styles.arrow}`} aria-hidden="true" />
                      </button>
                    ) : column.hideLabel ? (
                      // a header with no visible text still needs a name
                      // for screen readers ("Actions"): axe empty-table-header
                      <span className="visually-hidden">{column.label}</span>
                    ) : (
                      column.label
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          {loading ? (
            <tbody>
              {Array.from({ length: skeletonRows }, (_, index) => (
                <tr key={index} className={styles.row} aria-hidden="true">
                  {columns.map((column, columnIndex) => (
                    <td key={column.key} className={cellClass(column, columnIndex)}>
                      <CellSkeleton kind={column.skeleton} index={index} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ) : (
            <tbody key={bodyKey} data-busy={busy || undefined}>
              {rows.map((row, index) => {
                const id = rowKey(row)
                return (
                  <tr
                    key={id}
                    className={`${styles.row} ${onOpen ? styles.clickable : ''}`}
                    style={{ '--i': Math.min(index, 12) }}
                    data-fresh={freshIds?.has(id) || undefined}
                    data-selected={id === selectedId || undefined}
                    onClick={(event) => onRowClick(event, row)}
                  >
                    {columns.map((column, columnIndex) => (
                      <td key={column.key} className={cellClass(column, columnIndex)}>
                        <div className={styles.cell}>{column.render(row)}</div>
                        {busy && <CellSkeleton kind={column.skeleton} index={index} ghost />}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          )}
        </table>
      )}
    </div>
  )
}

// Phones: one card per row. The column marked card: 'title' is the top line,
// 'aside' sits at its right (the status), the rest is a label/value list.
function CardList({
  columns,
  rows,
  rowKey,
  sort,
  order,
  onSort,
  onRowClick,
  selectedId,
  freshIds,
  loading,
  busy,
  bodyKey,
  skeletonRows,
  caption,
}) {
  const title = columns.find((column) => column.card === 'title') ?? columns[0]
  const aside = columns.find((column) => column.card === 'aside')
  const meta = columns.filter((column) => column !== title && column !== aside && column.card !== false)
  const sortable = columns.filter((column) => column.sort)
  const current = sortable.find((column) => column.sort === sort)

  return (
    <>
      {onSort && sortable.length > 0 && (
        <div className={styles.cardSort}>
          <label htmlFor="hm-card-sort" className={styles.cardSortLabel}>
            Sort by
          </label>
          <select
            id="hm-card-sort"
            className="form-select form-select-sm"
            value={current?.sort ?? ''}
            onChange={(event) => {
              const column = sortable.find((item) => item.sort === event.target.value)
              if (column) onSort(column, column.sortFirst ?? 'asc')
            }}
          >
            {!current && <option value="">Default</option>}
            {sortable.map((column) => (
              <option key={column.key} value={column.sort}>
                {column.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={`btn btn-sm btn-outline-secondary ${styles.orderButton}`}
            data-order={order}
            onClick={() => current && onSort(current, flip(order))}
            disabled={!current}
            aria-label={
              order === 'asc' ? 'Ascending order, switch to descending' : 'Descending order, switch to ascending'
            }
          >
            <i className={`bi bi-arrow-up ${styles.arrow}`} aria-hidden="true" />
          </button>
        </div>
      )}
      {loading ? (
        <ul className={styles.cards} aria-hidden="true">
          {Array.from({ length: Math.min(skeletonRows, 5) }, (_, index) => (
            <li key={index} className={styles.card}>
              <CellSkeleton kind="media" index={index} />
              <Skeleton width="70%" height={11} style={{ marginTop: 14 }} />
            </li>
          ))}
        </ul>
      ) : (
        <ul key={bodyKey} className={styles.cards} aria-label={caption} data-busy={busy || undefined}>
          {rows.map((row, index) => {
            const id = rowKey(row)
            return (
              <li
                key={id}
                className={`${styles.card} ${styles.clickable}`}
                style={{ '--i': Math.min(index, 8) }}
                data-fresh={freshIds?.has(id) || undefined}
                data-selected={id === selectedId || undefined}
                onClick={(event) => onRowClick(event, row)}
              >
                <div className={styles.cardTop}>
                  <div className={styles.cardTitle}>{title.render(row)}</div>
                  {aside && <div className={styles.cardAside}>{aside.render(row)}</div>}
                </div>
                {meta.length > 0 && (
                  <dl className={styles.cardMeta}>
                    {meta.map((column) => (
                      <div key={column.key}>
                        {column.label && <dt>{column.label}</dt>}
                        <dd>{column.render(row)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

// The shimmer placeholder of one cell: an icon + two lines for the main
// column, a pill for a status, a line of varying width for the rest.
// `ghost`: laid over a real cell while the next page loads (see the SCSS).
function CellSkeleton({ kind = 'text', index = 0, ghost = false }) {
  const widths = ['72%', '58%', '84%', '64%']
  const content =
    kind === 'media' ? (
      <span className={styles.skelMedia}>
        <Skeleton circle width={36} height={36} />
        <span className={styles.skelLines}>
          <Skeleton width={widths[index % 4]} height={12} />
          <Skeleton width="45%" height={10} />
        </span>
      </span>
    ) : kind === 'badge' ? (
      <Skeleton width={84} height={22} radius={999} />
    ) : (
      <Skeleton width={widths[(index + 1) % 4]} height={12} />
    )
  return ghost ? (
    <span className={styles.ghost} aria-hidden="true">
      {content}
    </span>
  ) : (
    content
  )
}

// The link to a row's drawer, in its first cell: a real <a href="?…&id=">,
// so Tab reaches it, Enter opens it, and Ctrl/middle-click opens the drawer
// in a new tab. state.hmDrawer tells the page the drawer was opened by a
// click (closing it can go Back) rather than by a shared link.
export function RowLink({ to, className = '', children, ...rest }) {
  return (
    <Link to={to} state={{ hmDrawer: true }} preventScrollReset className={`${styles.rowLink} ${className}`} {...rest}>
      {children}
    </Link>
  )
}

// grow: the column that takes the free width and cuts its long text with
// "…" (see .grow in the SCSS); by default the first one
function cellClass(column, index) {
  const grow = column.grow ?? index === 0
  return [
    HIDE_BELOW[column.hideBelow],
    column.align === 'end' ? 'text-end' : '',
    grow ? styles.grow : '',
    column.className,
  ]
    .filter(Boolean)
    .join(' ')
}

function flip(order) {
  return order === 'asc' ? 'desc' : 'asc'
}
