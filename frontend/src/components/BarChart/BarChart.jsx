// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useRef, useState } from 'react'
import { useInView } from '../../hooks/useInView'
import { Icon3DOrBootstrap } from '../Icon3D/Icon3D'
import styles from './BarChart.module.scss'

// Day 11: the CSS bar chart of Day 10's earnings page, made reusable for the
// partner's earnings and the admin's "requests per day". No chart library:
// each bar is a <li> whose height is its share of the biggest bar.
//
//   <BarChart
//     data={days}                                   // one item per bar
//     series={[{ key: 'completed', label: 'Completed', tone: 'success' }]}
//     labelOf={(day) => 'Mon 14'}  titleOf={(day) => 'Monday 14 December'}
//     formatValue={formatNumber}
//   />
//
// Several series are STACKED (the first one at the bottom), e.g. fuel +
// commission + riders' share. An <ol> (not a canvas), so a screen reader
// reads every bar and amount.
//
// UI round "3D charts": every bar is a 3D column (BarChart.module.scss):
//   - the FRONT face is the stacked parts, lit from the left (gradient);
//   - each part has a SIDE face (::after, skewY(-45deg)) in a darker shade of
//     its own colour, and the top part has a TOP face (::before, skewX) in a
//     lighter one, so a stacked bar keeps its colours on every face;
//   - it stands on a tilted grid floor (rotateX) with a soft shadow, in front
//     of a back wall with grid lines;
//   - the bars grow up from the floor one after another (--i = the bar's
//     number x a stagger delay) once the chart is on the screen (useInView);
//   - hover or keyboard focus lifts the bar, makes it glow and shows a
//     tooltip with the date and every series (also the zeros).
// Keyboard: the chart is ONE tab stop; the arrow keys, Home and End move
// between the bars ("roving tabindex": only the current bar has tabIndex 0).
export function BarChart({
  data = [],
  series,
  labelOf,
  titleOf = labelOf,
  detailOf, // optional extra text per bar, e.g. "(3 jobs)"
  formatValue = (value) => String(value),
  height = 220,
  emptyText = 'Nothing to show yet.',
  legend = series.length > 1,
}) {
  const [viewRef, inView] = useInView()
  const listRef = useRef(null)
  const [active, setActive] = useState(null) // the bar that can take focus

  const totalOf = (item) => series.reduce((sum, part) => sum + (Number(item[part.key]) || 0), 0)
  const best = Math.max(0, ...data.map(totalOf))
  if (data.length === 0 || best === 0) return <p className="small text-muted-hm mb-0">{emptyText}</p>

  const many = data.length > 10 // a month: thinner bars, label every 5th
  const current = active !== null && active < data.length ? active : data.length - 1 // default: the latest day

  const moveTo = (index) => {
    const next = Math.max(0, Math.min(data.length - 1, index))
    setActive(next)
    listRef.current?.children[next]?.focus()
  }
  const onKeyDown = (event) => {
    const keys = { ArrowRight: current + 1, ArrowDown: current + 1, ArrowLeft: current - 1, ArrowUp: current - 1 }
    if (event.key in keys) moveTo(keys[event.key])
    else if (event.key === 'Home') moveTo(0)
    else if (event.key === 'End') moveTo(data.length - 1)
    else return
    event.preventDefault() // the arrows must not scroll the page
  }

  return (
    <div
      ref={viewRef}
      data-chart="bars-3d"
      className={`${styles.chart} ${many ? styles.many : ''} ${inView ? styles.shown : ''}`}
    >
      <div className={styles.stage} style={{ '--bars': data.length, height }}>
        <span className={styles.wall} aria-hidden="true" />
        <span className={styles.floor} aria-hidden="true" />
        <ol ref={listRef} className={styles.bars} onKeyDown={onKeyDown}>
          {data.map((item, index) => {
            const total = totalOf(item)
            const parts = series.map((part) => ({ ...part, value: Number(item[part.key]) || 0 }))
            const describe = parts
              .filter((part) => part.value > 0)
              .map((part) => `${part.label} ${formatValue(part.value)}`)
              .join(', ')
            const extra = detailOf ? ` ${detailOf(item)}` : ''
            const title = `${titleOf(item)}: ${series.length > 1 ? describe || formatValue(0) : formatValue(total)}${extra}`
            // The bar's share of the best bar, at least 4 % so a small value is seen
            const share = total > 0 ? Math.max(0.04, total / best) : 0
            const edge = index < 2 ? 'start' : index > data.length - 3 ? 'end' : undefined
            return (
              <li
                key={labelOf(item) + index}
                className={styles.col}
                style={{ '--i': index, '--p': share }}
                data-edge={edge}
                tabIndex={index === current ? 0 : -1}
                onFocus={() => setActive(index)}
              >
                <span className="visually-hidden">{title}</span>
                <span className={styles.plot} aria-hidden="true">
                  {total > 0 && (
                    <>
                      <span className={styles.shadow} />
                      <span className={styles.bar}>
                        {parts
                          .filter((part) => part.value > 0)
                          .map((part) => (
                            <span
                              key={part.key}
                              className={`${styles.part} ${styles[part.tone ?? 'primary']}`}
                              style={{ flexGrow: part.value }}
                            />
                          ))}
                      </span>
                    </>
                  )}
                  <span className={styles.tip}>
                    <strong>{titleOf(item)}</strong>
                    {parts.map((part) => (
                      <span key={part.key} className={styles.tipRow}>
                        <span className={`${styles.swatch} ${styles[part.tone ?? 'primary']}`} />
                        {part.label}
                        <b>{formatValue(part.value)}</b>
                      </span>
                    ))}
                    {detailOf && <span className={styles.tipDetail}>{detailOf(item)}</span>}
                  </span>
                </span>
                <span className={styles.label} aria-hidden="true">
                  {!many || index % 5 === 0 || index === data.length - 1 ? labelOf(item) : ''}
                </span>
              </li>
            )
          })}
        </ol>
      </div>
      {legend && (
        <ul className={styles.legend} aria-hidden="true">
          {series.map((part) => (
            <li key={part.key}>
              <span className={`${styles.swatch} ${styles[part.tone ?? 'primary']}`} />
              {part.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// A horizontal bar list: "service mix", "top providers". Each row's bar is
// its share of the biggest value.
// UI round "3D charts": the bars are glossy 3D tubes (.hm-tube in
// styles/_charts3d.scss) that fill up one after another once the list is on
// the screen; iconOf may now give a 3D icon name (the service mix does).
export function BarList({ items, valueOf, labelOf, iconOf, formatValue = String, tone = 'primary' }) {
  const [viewRef, inView] = useInView()
  const best = Math.max(0, ...items.map((item) => Number(valueOf(item)) || 0))
  return (
    <ul ref={viewRef} className={`${styles.barList} hm-tube-list ${inView ? 'is-visible' : ''}`}>
      {items.map((item, index) => {
        const value = Number(valueOf(item)) || 0
        return (
          <li key={labelOf(item)} style={{ '--i': index }}>
            <div className={styles.barListRow}>
              <span className={styles.barListLabel}>
                {iconOf && <Icon3DOrBootstrap icon={iconOf(item)} size={26} float={false} className="text-primary" />}
                <span className="text-truncate">{labelOf(item)}</span>
              </span>
              <strong>{formatValue(value)}</strong>
            </div>
            <div className="hm-tube" role="img" aria-label={`${labelOf(item)}: ${formatValue(value)}`}>
              <span
                className={`hm-tube-fill ${styles.tubeTone} ${styles[tone]}`}
                style={{ width: `${best > 0 ? (value / best) * 100 : 0}%` }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
