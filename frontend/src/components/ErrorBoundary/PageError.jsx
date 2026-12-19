// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { EmptyState } from '../EmptyState/EmptyState'
import { isChunkLoadError } from './isChunkLoadError'

// Day 13: the fallback INSIDE a dashboard (DashboardLayout). Only the page
// area shows the error; the sidebar and the topbar keep working, so the
// user can go somewhere else or try again.
export function PageError({ error, reset }) {
  const download = isChunkLoadError(error)

  return (
    <EmptyState
      tone="danger"
      icon={download ? 'bi-wifi-off' : 'bi-bug-fill'}
      title={download ? 'This page could not be loaded' : 'This page stopped working'}
      message={
        download
          ? 'Check your internet connection. If Hamraah was just updated, reloading gets the new version.'
          : 'Something went wrong while showing this page. Your data is safe. Try again, or open another page from the menu.'
      }
      action={
        <div className="d-flex flex-wrap gap-2 justify-content-center">
          <button type="button" className="btn btn-primary" onClick={download ? () => window.location.reload() : reset}>
            <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" /> {download ? 'Reload' : 'Try again'}
          </button>
        </div>
      }
    />
  )
}
