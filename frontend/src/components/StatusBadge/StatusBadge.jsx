// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { humanize } from '../../utils/format'

// Colour of each RequestStatus (backend/src/common/enums.ts). Bootstrap's
// "subtle" badges keep enough contrast in light and dark mode.
const TONE = {
  REQUESTED: 'info',
  SEARCHING: 'info',
  ACCEPTED: 'primary',
  ON_THE_WAY: 'primary',
  ARRIVED: 'primary',
  IN_PROGRESS: 'primary',
  COMPLETED: 'success',
  CANCELLED: 'secondary',
}

export function StatusBadge({ status }) {
  const tone = TONE[status] ?? 'secondary'
  return (
    <span className={`badge rounded-pill bg-${tone}-subtle text-${tone}-emphasis border border-${tone}-subtle`}>
      {humanize(status)}
    </span>
  )
}
