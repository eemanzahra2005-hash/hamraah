// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { PAGE_SIZES } from '../utils/pagination'
import { useKeyedFetch } from './useKeyedFetch'
import { useLocalStorage } from './useLocalStorage'
import { useSearchBox, useUrlFilters } from './useUrlFilters'

const ORDERS = ['asc', 'desc']
const EMPTY = new Set()
const NOTHING = { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 }, counts: undefined }

// UI round "professional tables": everything a list page needs, written once
// and used by the nine tables (admin requests, users, approvals, reviews,
// fuel receipts, SOS; customer requests; provider and partner jobs).
//
//   const list = useListPage({
//     filters: ['status', 'from', 'to'],   URL names sent to the API as-is
//     sorts: ['createdAt', 'price'],       the backend's whitelist (else no sorting)
//     fetch: (params, signal, options) => requestsApi.mine(params, signal, options),
//     invalid: (values) => values.from > values.to && values.to ? 'bad-range' : null,
//   })
//
// THE URL IS THE STATE: ?status=&q=&from=&to=&page=&limit=&sort=&order=&id=
// A reload, the Back button, a bookmark or a shared link shows the same list
// with the same drawer open. The API only gets sort/order when they are not
// the default (shorter URLs, and the default is the server's job).
//
// Page size: ?limit= if present, else the size the user picked last time
// (localStorage), else 20.
//
// LIVE: refreshSoon() is called by the page's socket listener. It waits
// 500 ms (a burst of events, e.g. accept + on the way, makes ONE request),
// then reloads silently (no progress bar, rows stay) and marks the rows
// that were not there before as "fresh" (they slide in and flash).
//
// DRAWER: ?id= is the open row. openRow() PUSHES a history entry, so the
// phone's Back button closes the drawer; closeDrawer() goes back if the
// drawer was opened by a click, or removes ?id= if it came from a link.
export function useListPage({
  filters = [],
  sorts = [],
  defaultSort = 'createdAt',
  defaultOrder = 'desc',
  fetch,
  invalid,
  searchParam = 'search',
}) {
  const { params, get, update, page } = useUrlFilters()
  const search = useSearchBox(get, update)
  const navigate = useNavigate()
  const location = useLocation()

  const [savedSize, setSavedSize] = useLocalStorage('hamraah.pageSize', 20)
  const urlLimit = Number(get('limit'))
  const limit = PAGE_SIZES.includes(urlLimit) ? urlLimit : PAGE_SIZES.includes(savedSize) ? savedSize : 20

  // Unknown values in a hand-typed URL fall back to the default instead of
  // reaching the API (which would answer 400)
  const sort = sorts.includes(get('sort')) ? get('sort') : defaultSort
  const order = ORDERS.includes(get('order')) ? get('order') : defaultOrder

  const values = Object.fromEntries(filters.map((name) => [name, get(name)]))
  const problem = invalid?.(values) ?? null

  const query = { page, limit }
  for (const [name, value] of Object.entries(values)) if (value) query[name] = value
  if (search.query) query[searchParam] = search.query
  if (sort !== defaultSort || order !== defaultOrder) Object.assign(query, { sort, order })
  const key = problem ? `invalid:${problem}` : JSON.stringify(query)

  const list = useKeyedFetch(key, (signal, options) =>
    // A bad range (from after to) is not sent: the server would answer 400
    problem ? Promise.resolve(NOTHING) : fetch(query, signal, options),
  )
  const shown = list.data ?? list.previous
  const rows = shown?.data ?? []

  // ---------- Live refresh + fresh rows ----------
  const [fresh, setFresh] = useState({ key: null, ids: EMPTY })
  const timer = useRef(null)
  const refresh = list.refresh
  const refreshSoon = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      const result = await refresh()
      if (!result) return
      const before = new Set((result.before?.data ?? []).map((row) => row.id))
      const added = (result.after?.data ?? []).map((row) => row.id).filter((id) => !before.has(id))
      if (added.length === 0) return
      // The set GROWS until the page or filters change: removing an id
      // would change the row's animation and replay its entrance
      setFresh((current) => ({ key: list.shownKey, ids: new Set([...current.ids, ...added]) }))
    }, 500)
    // list.shownKey is read when the timer fires
  }, [refresh, list.shownKey])
  useEffect(() => () => clearTimeout(timer.current), [])
  const freshIds = fresh.key === list.shownKey ? fresh.ids : EMPTY

  // ---------- Sort + page size ----------
  const setSort = useCallback(
    (nextSort, nextOrder) => {
      const isDefault = nextSort === defaultSort && nextOrder === defaultOrder
      update({ sort: isDefault ? '' : nextSort, order: isDefault ? '' : nextOrder })
    },
    [update, defaultSort, defaultOrder],
  )
  const setLimit = useCallback(
    (size) => {
      setSavedSize(size)
      update({ limit: size === 20 ? '' : size })
    },
    [setSavedSize, update],
  )

  // ---------- Drawer ----------
  const selectedId = get('id')
  const hrefFor = useCallback(
    (id) => {
      const next = new URLSearchParams(params)
      next.set('id', id)
      return `?${next}`
    },
    [params],
  )
  const openRow = useCallback((id) => update({ id }, { push: true, state: { hmDrawer: true } }), [update])
  const closeDrawer = useCallback(() => {
    if (location.state?.hmDrawer) navigate(-1)
    else update({ id: '' })
  }, [location.state, navigate, update])

  // ---------- Filters ----------
  const filtered = Boolean(search.query) || Object.values(values).some(Boolean)
  const clearAll = () => {
    search.clear()
    update({ q: '', ...Object.fromEntries(filters.map((name) => [name, ''])) })
  }

  return {
    get,
    update,
    values,
    search,
    problem,
    query, // the API parameters of the current list (CSV export reuses them)
    page,
    limit,
    setLimit,
    sort,
    order,
    setSort,
    list,
    shown,
    rows,
    meta: shown?.meta,
    counts: shown?.counts,
    loading: !shown && !list.error, // first load: skeleton rows
    busy: Boolean(shown) && list.loading, // next page/filter: the rows shimmer
    bodyKey: list.shownKey,
    freshIds,
    refreshSoon,
    selectedId,
    openRow,
    closeDrawer,
    hrefFor,
    filtered,
    clearAll,
  }
}

// The row whose drawer is open (users, approvals, reviews, receipts, SOS).
// Usually it is on the page already; a deep link (?id= of a row on another
// page, or from the Ctrl+K palette) loads it with fetchOne(id) when the
// API has a "get one" route. The last row is kept while the drawer slides
// out, so its content does not go blank during the animation.
export function useSelectedRow(list, fetchOne) {
  const id = list.selectedId
  const onPage = id ? list.rows.find((row) => row.id === id) : null
  const one = useKeyedFetch(id && !onPage && fetchOne ? `one:${id}` : 'none', (signal) =>
    id && !onPage && fetchOne ? fetchOne(id, signal) : Promise.resolve(null),
  )
  const row = onPage ?? (one.data?.id === id ? one.data : null)
  const [last, setLast] = useState(null)
  if (row && row !== last) setLast(row)
  return {
    open: Boolean(id),
    row: row ?? (id ? null : last),
    missing: Boolean(id) && !row && (!fetchOne || Boolean(one.error)),
    error: one.error,
    reload: one.reload,
    refresh: one.refresh,
  }
}
