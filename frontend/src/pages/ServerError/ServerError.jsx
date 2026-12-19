// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { isChunkLoadError } from '../../components/ErrorBoundary/isChunkLoadError'
import { StatusPage } from '../../components/StatusPage/StatusPage'

// Day 13: the friendly "500" page. The ErrorBoundary around the whole app
// (App.jsx) shows it when something breaks outside a dashboard page.
//
// It is NOT lazy-loaded on purpose: it must work when nothing else can be
// downloaded (offline, or a broken deploy). The buttons use a full page
// load (a plain <a href> and location.reload), which starts the app fresh.
export default function ServerError({ error }) {
  const download = isChunkLoadError(error)

  return (
    <StatusPage
      code="500"
      title={download ? 'Hamraah could not load this page' : 'Something went wrong on our side'}
      docTitle="Something went wrong"
      text={
        download
          ? 'Check your internet connection and reload. In an emergency call Rescue 1122 or Police 15.'
          : 'Sorry, this page crashed. Reloading usually helps. Your bookings and payments are safe on our server.'
      }
      actions={
        <>
          <button type="button" className="btn btn-primary btn-lg" onClick={() => window.location.reload()}>
            <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" /> Reload page
          </button>
          <a href="/" className="btn btn-outline-secondary btn-lg">
            <i className="bi bi-house-door-fill me-1" aria-hidden="true" /> Home page
          </a>
        </>
      }
    />
  )
}
