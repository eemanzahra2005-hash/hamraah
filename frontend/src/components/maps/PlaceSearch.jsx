// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useId, useRef, useState } from 'react'
import { searchPlaces } from '../../api/nominatim'
import styles from './PlaceSearch.module.scss'

// Fix: maps. "Search a place" above the map (Pakistan only, Nominatim).
// It searches when Enter or the button is pressed, NOT while typing:
// Nominatim's policy forbids search-as-you-type.
// It is a <div role="search">, not a <form>: the map sits inside other forms
// (registration, booking), and a form inside a form is invalid HTML; Enter
// here must not submit the outer form either.
//
//   <PlaceSearch onSelect={({ lat, lng, label }) => …} isAllowed={(place) => true} />
export function PlaceSearch({ onSelect, initialQuery = '', isAllowed = () => true }) {
  const [query, setQuery] = useState(initialQuery)
  const [state, setState] = useState({ status: 'idle', places: [], error: null })
  const abortRef = useRef(null)
  const id = useId()
  const listId = `${id}-results`

  // A new hint (e.g. the place heard by voice booking) fills an EMPTY box.
  // Adjusted DURING render when the prop changes (React's recommended way,
  // instead of an effect that would render twice)
  const [lastHint, setLastHint] = useState(initialQuery)
  if (initialQuery !== lastHint) {
    setLastHint(initialQuery)
    if (initialQuery && !query) setQuery(initialQuery)
  }

  useEffect(() => () => abortRef.current?.abort(), [])

  const search = async () => {
    const text = query.trim()
    if (text.length < 2) {
      setState({ status: 'error', places: [], error: 'Type at least 2 letters of a place.' })
      return
    }
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setState({ status: 'loading', places: [], error: null })
    try {
      const places = await searchPlaces(text, { signal: controller.signal })
      setState({ status: places.length ? 'done' : 'empty', places, error: null })
    } catch (failure) {
      if (failure?.name === 'AbortError') return
      setState({
        status: 'error',
        places: [],
        error: 'Place search is not available right now. Tap the map or use your location instead.',
      })
    }
  }

  const choose = (place) => {
    onSelect(place)
    setQuery(place.label)
    setState({ status: 'idle', places: [], error: null })
  }

  const close = () => setState({ status: 'idle', places: [], error: null })

  return (
    <div
      className={styles.search}
      role="search"
      // Focus left the search (a tap on the map, Tab away): close the list
      onBlur={(event) => {
        if (state.status !== 'loading' && !event.currentTarget.contains(event.relatedTarget)) close()
      }}
    >
      <label htmlFor={id} className="visually-hidden">
        Search a place in Pakistan
      </label>
      <div className="input-group input-group-sm">
        <span className="input-group-text" aria-hidden="true">
          <i className="bi bi-search" />
        </span>
        <input
          id={id}
          type="search"
          className="form-control"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault() // never submit the form around the map
              search()
            }
            if (event.key === 'Escape') close()
          }}
          placeholder="Search a place, e.g. Faisal Mosque"
          autoComplete="off"
          enterKeyHint="search"
          aria-controls={listId}
          aria-expanded={state.status === 'done'}
        />
        <button type="button" className="btn btn-primary" onClick={search} disabled={state.status === 'loading'}>
          {state.status === 'loading' ? (
            <span className="spinner-border spinner-border-sm" aria-hidden="true" />
          ) : (
            'Search'
          )}
          <span className="visually-hidden">{state.status === 'loading' ? 'Searching…' : ''}</span>
        </button>
      </div>

      <div id={listId} className={styles.results} aria-live="polite">
        {state.status === 'done' && (
          <ul className={styles.list}>
            {state.places.map((place) => {
              const allowed = isAllowed(place)
              return (
                <li key={place.id}>
                  <button
                    type="button"
                    className={styles.result}
                    // keep the focus in the box: Safari does not focus a
                    // clicked button, so the blur above would close the list
                    // before this click arrives
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(place)}
                    disabled={!allowed}
                    title={place.full}
                  >
                    <i className="bi bi-geo-alt-fill" aria-hidden="true" />
                    <span className="min-w-0">
                      <strong>{place.label}</strong>
                      <small>
                        {allowed ? place.full : 'Outside Islamabad / Rawalpindi: we cannot send help there yet'}
                      </small>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {state.status === 'empty' && <p className={styles.message}>No place with that name was found in Pakistan.</p>}
        {state.status === 'error' && <p className={`${styles.message} text-danger`}>{state.error}</p>}
      </div>
    </div>
  )
}
