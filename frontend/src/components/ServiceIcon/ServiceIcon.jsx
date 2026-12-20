// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { serviceStyle } from '../../config/services'
import { Icon3D } from '../Icon3D/Icon3D'
import styles from './ServiceIcon.module.scss'

// UI round "professional tables": the 3D icon of a service (fuel can,
// wheel, battery, wrench) on a soft tile in the service's colour, used in
// the table rows, cards, drawers and the Ctrl+K results.
// float={false}: a column of bobbing icons would make the table hard to
// read; the icon tilts a little when its row is hovered instead (CSS).
// Decorative (alt=""): the service name is written next to it.
export function ServiceIcon({ code, size = 36 }) {
  const look = serviceStyle(code)
  return (
    <span className={styles.tile} style={{ '--tile': `${size + 8}px`, '--tone': look.color }}>
      <Icon3D name={look.icon3d} size={size} float={false} />
    </span>
  )
}
