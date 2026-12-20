// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useInView } from '../../hooks/useInView'

// Fades its content up when it scrolls into view (useInView + the
// .hm-reveal / .hm-stagger classes of _motion.scss).
//
//   <Reveal as="section" className="card">...</Reveal>      the box fades up
//   <Reveal className="row g-3" stagger>...cols...</Reveal> each child fades
//                                                           up after the other
//
// `as` picks the HTML tag, so the page keeps its semantic elements
// (section, ul, ol...). Every other prop (aria-*, id...) is passed on.
export function Reveal({ as: Tag = 'div', stagger = false, className = '', children, ...rest }) {
  const [ref, inView] = useInView()
  const classes = [stagger ? 'hm-stagger' : 'hm-reveal', inView ? 'is-visible' : '', className]
    .filter(Boolean)
    .join(' ')

  return (
    <Tag ref={ref} className={classes} {...rest}>
      {children}
    </Tag>
  )
}
