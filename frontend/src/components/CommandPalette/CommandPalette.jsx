// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { adminApi } from '../../api/adminApi'
import { partnersApi } from '../../api/partnersApi'
import { providerApi } from '../../api/providerApi'
import { requestsApi } from '../../api/requestsApi'
import { NAVIGATION } from '../../config/navigation'
import { useDebounce } from '../../hooks/useDebounce'
import { useTheme } from '../../hooks/useTheme'
import { REQUEST_LIST_PATH } from '../../utils/commandPalette'
import { formatPKR, shortId } from '../../utils/format'
import { lockScroll } from '../../utils/scrollLock'
import { Avatar } from '../Avatar/Avatar'
import { Icon3DOrBootstrap } from '../Icon3D/Icon3D'
import { ServiceIcon } from '../ServiceIcon/ServiceIcon'
import { StatusBadge } from '../StatusBadge/StatusBadge'
import styles from './CommandPalette.module.scss'

const SEARCH = { silent: true } // typing does not run the top progress bar
const REQUEST_SEARCH = {
  ADMIN: (params, signal) => adminApi.requests(params, signal, SEARCH),
  CUSTOMER: (params, signal) => requestsApi.mine(params, signal, SEARCH),
  PROVIDER: (params, signal) => providerApi.jobs(params, signal, SEARCH),
  PARTNER: (params, signal) => partnersApi.requests(params, signal, SEARCH),
}

// UI round "professional tables": the Ctrl+K command palette.
// Type to jump to any page of your portal, run an action (dark mode), or
// find a request (by service, address, plate, customer name or its short
// id "#1A2B3C4D") and, for admins, a user. A request opens in its list's
// drawer (?id=), so Esc/Back returns to where you were.
//
// Accessibility: the WAI-ARIA "combobox with listbox" pattern.
//  - the focus STAYS in the text box; ↑ ↓ move a highlighted option and
//    aria-activedescendant tells the screen reader which one it is
//  - Enter runs it, Esc closes, Tab does not leave the dialog
//  - the results are grouped (role="group" with a visible heading)
//  - the number of results is announced (aria-live) after typing stops
export default function CommandPalette({ role, onClose }) {
  const navigate = useNavigate()
  const { isDark, toggleTheme } = useTheme()
  const baseId = useId()
  const inputRef = useRef(null)
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)
  const query = text.trim()
  const debounced = useDebounce(query, 250)
  const [found, setFound] = useState({ query: '', requests: [], users: [], failed: false })

  useEffect(() => {
    inputRef.current?.focus()
    return lockScroll()
  }, [])

  // Search the server after 250 ms without typing; a newer search aborts
  // the older one (AbortController), so results never arrive out of order
  useEffect(() => {
    if (debounced.length < 2) return undefined
    const controller = new AbortController()
    const searches = [REQUEST_SEARCH[role]?.({ search: debounced, limit: 5 }, controller.signal)]
    if (role === 'ADMIN') searches.push(adminApi.users({ search: debounced, limit: 4 }, controller.signal, SEARCH))
    Promise.allSettled(searches).then(([requests, users]) => {
      if (controller.signal.aborted) return
      setFound({
        query: debounced,
        requests: requests?.status === 'fulfilled' ? requests.value.data : [],
        requestTotal: requests?.status === 'fulfilled' ? requests.value.meta.total : 0,
        users: users?.status === 'fulfilled' ? users.value.data : [],
        userTotal: users?.status === 'fulfilled' ? users.value.meta.total : 0,
        failed: requests?.status === 'rejected',
      })
    })
    return () => controller.abort()
  }, [debounced, role])

  const go = (to) => navigate(to, { state: { hmDrawer: true } })
  const listPath = REQUEST_LIST_PATH[role]
  const searching = query.length >= 2 && found.query !== query
  const results = query.length >= 2 && found.query === query ? found : null

  // ---------- The options, in groups ----------
  const groups = []
  const pages = (NAVIGATION[role] ?? [])
    .filter((item) => !item.hidden && matches(`${item.label} ${item.to}`, query))
    .map((item) => ({
      id: `page${item.to}`,
      label: item.label,
      hint: 'Page',
      icon: <Icon3DOrBootstrap icon={item.icon} size={26} float={false} />,
      run: () => navigate(item.to),
    }))
  if (pages.length) groups.push({ title: 'Pages', items: query ? pages : pages.slice(0, 7) })

  const actions = [
    {
      id: 'theme',
      label: isDark ? 'Switch to light mode' : 'Switch to dark mode',
      hint: 'Action',
      icon: <i className={`bi ${isDark ? 'bi-sun-fill' : 'bi-moon-stars-fill'}`} aria-hidden="true" />,
      run: toggleTheme,
    },
  ].filter((item) => matches(`${item.label} theme dark light`, query))
  if (actions.length) groups.push({ title: 'Actions', items: actions })

  if (results?.requests.length) {
    const items = results.requests.map((request) => ({
      id: `request-${request.id}`,
      label: `${request.service.name} ${shortId(request.id)}`,
      sub: [request.customer?.name, request.address].filter(Boolean).join(' · '),
      aside: <StatusBadge status={request.status} live={false} />,
      icon: <ServiceIcon code={request.service.code} size={28} />,
      hint: formatPKR(request.finalPrice ?? request.priceEstimate),
      run: () => go(`${listPath}?id=${request.id}`),
    }))
    if (results.requestTotal > items.length) {
      items.push({
        id: 'requests-all',
        label: `See all ${results.requestTotal} matching requests`,
        icon: <i className="bi bi-arrow-right-circle" aria-hidden="true" />,
        run: () => navigate(`${listPath}?q=${encodeURIComponent(query)}`),
      })
    }
    groups.push({ title: role === 'PROVIDER' || role === 'PARTNER' ? 'Jobs' : 'Requests', items })
  }

  if (results?.users.length) {
    const items = results.users.map((user) => ({
      id: `user-${user.id}`,
      label: user.name,
      sub: user.email,
      icon: <Avatar name={user.name} size="sm" />,
      hint: user.role.charAt(0) + user.role.slice(1).toLowerCase(),
      run: () => go(`/admin/users?id=${user.id}`),
    }))
    if (results.userTotal > items.length) {
      items.push({
        id: 'users-all',
        label: `See all ${results.userTotal} matching users`,
        icon: <i className="bi bi-arrow-right-circle" aria-hidden="true" />,
        run: () => navigate(`/admin/users?q=${encodeURIComponent(query)}`),
      })
    }
    groups.push({ title: 'Users', items })
  }

  const flat = groups.flatMap((group) => group.items)
  const current = Math.min(active, flat.length - 1)
  const optionId = (item) => `${baseId}-${item.id}`
  const activeItem = flat[current]
  const activeOptionId = activeItem ? optionId(activeItem) : undefined

  // Keep the highlighted option visible while moving with the arrows
  useEffect(() => {
    if (activeOptionId) document.getElementById(activeOptionId)?.scrollIntoView?.({ block: 'nearest' })
  }, [activeOptionId])

  const run = (item) => {
    onClose()
    item.run()
  }

  const onKeyDown = (event) => {
    const count = flat.length
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!count) return
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((current + step + count) % count) // wraps round at both ends
    } else if (event.key === 'Home' && event.ctrlKey) {
      event.preventDefault()
      setActive(0)
    } else if (event.key === 'End' && event.ctrlKey) {
      event.preventDefault()
      setActive(Math.max(0, count - 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (activeItem) run(activeItem)
    } else if (event.key === 'Escape') {
      event.preventDefault() // the drawer underneath must not close too
      event.stopPropagation()
      onClose()
    } else if (event.key === 'Tab') {
      event.preventDefault() // the focus stays in the box (focus trap)
    }
  }

  const listId = `${baseId}-list`
  const status = searching
    ? 'Searching…'
    : query.length >= 2
      ? `${flat.length} ${flat.length === 1 ? 'result' : 'results'}`
      : query.length === 1
        ? 'Type one more letter to search requests'
        : ''

  return createPortal(
    <div className={styles.root}>
      <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      <div className={styles.panel} role="dialog" aria-modal="true" aria-label="Search and jump">
        <div className={styles.searchRow}>
          <i className={`bi bi-search ${styles.searchIcon}`} aria-hidden="true" />
          <input
            ref={inputRef}
            className={styles.input}
            type="text"
            role="combobox"
            aria-label="Search pages, requests and users"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
            aria-describedby={`${baseId}-help`}
            placeholder={
              role === 'ADMIN'
                ? 'Jump to a page, or search requests, #id, users…'
                : 'Jump to a page, or search your requests and #id…'
            }
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
            autoComplete="off"
            spellCheck="false"
            maxLength={60}
          />
          {searching && <span className={`spinner-border spinner-border-sm ${styles.spinner}`} aria-hidden="true" />}
          <kbd className={styles.escKey}>Esc</kbd>
        </div>

        <div id={listId} role="listbox" aria-label="Results" className={styles.list}>
          {groups.map((group) => (
            <div key={group.title} role="group" aria-labelledby={`${baseId}-${group.title}`} className={styles.group}>
              <div id={`${baseId}-${group.title}`} className={styles.groupTitle} role="presentation">
                {group.title}
              </div>
              {group.items.map((item) => {
                const selected = item === activeItem
                return (
                  <div
                    key={item.id}
                    id={optionId(item)}
                    role="option"
                    aria-selected={selected}
                    className={styles.option}
                    // mousemove, not mouseenter: a list scrolling under a
                    // still mouse must not steal the highlight
                    onMouseMove={() => !selected && setActive(flat.indexOf(item))}
                    onMouseDown={(event) => event.preventDefault()} // keep the focus in the box
                    onClick={() => run(item)}
                  >
                    <span className={styles.optionIcon}>{item.icon}</span>
                    <span className={styles.optionText}>
                      <span className={styles.optionLabel}>{highlight(item.label, query)}</span>
                      {item.sub && <span className={styles.optionSub}>{item.sub}</span>}
                    </span>
                    {item.aside}
                    {item.hint && <span className={styles.optionHint}>{item.hint}</span>}
                    <i className={`bi bi-arrow-return-left ${styles.enter}`} aria-hidden="true" />
                  </div>
                )
              })}
            </div>
          ))}
          {flat.length === 0 && !searching && (
            <div className={styles.none}>
              <i className="bi bi-search" aria-hidden="true" />
              {results?.failed ? 'The search did not work. Check your connection.' : `No results for “${query}”`}
            </div>
          )}
        </div>

        <div className={styles.footer} id={`${baseId}-help`}>
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> move
          </span>
          <span>
            <kbd>Enter</kbd> open
          </span>
          <span>
            <kbd>Esc</kbd> close
          </span>
          <span className={styles.status} aria-live="polite">
            {status}
          </span>
        </div>
      </div>
    </div>,
    document.body,
  )
}

// Every word typed must appear in the text (any order, any case)
function matches(text, query) {
  if (!query) return true
  const haystack = text.toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word.replace(/^#/, '')))
}

// The typed text in bold inside a page name ("Re<b>que</b>sts")
function highlight(label, query) {
  const word = query.replace(/^#/, '').split(/\s+/)[0]
  if (!word) return label
  const at = label.toLowerCase().indexOf(word.toLowerCase())
  if (at < 0) return label
  return (
    <>
      {label.slice(0, at)}
      <mark className={styles.mark}>{label.slice(at, at + word.length)}</mark>
      {label.slice(at + word.length)}
    </>
  )
}
