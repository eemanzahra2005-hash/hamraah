// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// A Bootstrap button that shows a spinner and blocks double clicks while a
// request runs. Every other prop (onClick, type, className...) is passed on.
// UI animations: the spinner pops in (.hm-btn-spinner), and every .btn has
// the hover shine and the press (scale 0.97) from _motion.scss / main.scss.
//
//   <LoadingButton loading={status === 'loading'} loadingText="Signing in…">Sign in</LoadingButton>
export function LoadingButton({
  loading = false,
  loadingText,
  variant = 'primary',
  className = '',
  disabled,
  children,
  type = 'button',
  ...rest
}) {
  return (
    <button
      type={type}
      className={`btn btn-${variant} d-inline-flex align-items-center justify-content-center gap-2 ${className}`}
      disabled={disabled || loading}
      aria-busy={loading}
      {...rest}
    >
      {loading && (
        <span className="hm-btn-spinner" aria-hidden="true">
          <span className="spinner-border spinner-border-sm" />
        </span>
      )}
      <span>{loading && loadingText ? loadingText : children}</span>
    </button>
  )
}
