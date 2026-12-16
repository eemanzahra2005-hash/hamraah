// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import styles from './Skeleton.module.scss'

// Grey "shimmer" placeholder shown while data loads. Better than a spinner:
// the page keeps its layout, so nothing jumps when the real content arrives.
//
//   <Skeleton width="60%" height={14} />         a line of text
//   <Skeleton circle width={44} height={44} />  an avatar or icon
export function Skeleton({ width = '100%', height = 16, circle = false, radius, className = '', style }) {
  return (
    <span
      className={`${styles.skeleton} ${className}`}
      style={{
        width,
        height,
        borderRadius: circle ? '50%' : radius,
        ...style,
      }}
      aria-hidden="true" // screen readers get the aria-busy of the parent instead
    />
  )
}

// A few lines of text, the last one shorter (looks like a paragraph)
export function SkeletonText({ lines = 3 }) {
  return (
    <span className={styles.stack} aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} height={12} width={i === lines - 1 ? '60%' : '100%'} />
      ))}
    </span>
  )
}
