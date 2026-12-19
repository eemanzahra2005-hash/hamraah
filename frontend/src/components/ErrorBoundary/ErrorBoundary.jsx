// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Component } from 'react'

// Day 13: an Error Boundary catches an error thrown while React RENDERS the
// components inside it, and shows a fallback instead of a white screen.
// It must be a CLASS component: function components have no
// getDerivedStateFromError / componentDidCatch (React has no hook for it).
//
//   <ErrorBoundary resetKey={pathname} fallback={({ error, reset }) => <PageError ... />}>
//     <Outlet />
//   </ErrorBoundary>
//
// It does NOT catch errors in event handlers, timers or API calls (those are
// handled where they happen: toasts and error states). It catches bugs in
// render code and a lazy page whose JavaScript file failed to download.
export class ErrorBoundary extends Component {
  state = { error: null }

  // Render phase: switch to the fallback on the next render
  static getDerivedStateFromError(error) {
    return { error }
  }

  // Commit phase: the place to report the error to a logging service.
  // React already prints it in the browser console in development.
  componentDidCatch(error, info) {
    this.props.onError?.(error, info)
  }

  // A new resetKey (e.g. the user clicked another link) clears the error,
  // so one broken page does not keep the whole app broken
  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.reset()
    }
  }

  reset = () => this.setState({ error: null })

  render() {
    const { error } = this.state
    if (error) return this.props.fallback({ error, reset: this.reset })
    return this.props.children
  }
}
