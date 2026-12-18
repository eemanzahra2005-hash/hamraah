// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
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
// reads every bar and amount; the tooltip (title) shows the same on hover.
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
  const totalOf = (item) => series.reduce((sum, part) => sum + (Number(item[part.key]) || 0), 0)
  const best = Math.max(0, ...data.map(totalOf))
  if (data.length === 0 || best === 0) return <p className="small text-muted-hm mb-0">{emptyText}</p>

  const many = data.length > 10 // a month: label every 5th bar only
  return (
    <div>
      <ol className={styles.chart} style={{ '--bars': data.length, height }}>
        {data.map((item, index) => {
          const total = totalOf(item)
          const parts = series
            .map((part) => ({ ...part, value: Number(item[part.key]) || 0 }))
            .filter((part) => part.value > 0)
          const describe = parts.map((part) => `${part.label} ${formatValue(part.value)}`).join(', ')
          const title = `${titleOf(item)}: ${series.length > 1 ? describe || formatValue(0) : formatValue(total)}${
            detailOf ? ` ${detailOf(item)}` : ''
          }`
          return (
            <li key={labelOf(item) + index} className={styles.col} title={title}>
              <span className="visually-hidden">{title}</span>
              <span className={styles.track} aria-hidden="true">
                {/* The bar: its height is its share of the best bar (at least
                    4% so a small value is still visible); the parts split it */}
                <span
                  className={styles.bar}
                  style={{ height: `${total > 0 ? Math.max(4, Math.round((total / best) * 100)) : 0}%` }}
                >
                  {parts.map((part) => (
                    <span
                      key={part.key}
                      className={`${styles.part} ${styles[part.tone ?? 'primary']}`}
                      style={{ flexGrow: part.value }}
                    />
                  ))}
                </span>
              </span>
              <span className={styles.label} aria-hidden="true">
                {!many || index % 5 === 0 || index === data.length - 1 ? labelOf(item) : ''}
              </span>
            </li>
          )
        })}
      </ol>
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
export function BarList({ items, valueOf, labelOf, iconOf, formatValue = String, tone = 'primary' }) {
  const best = Math.max(0, ...items.map((item) => Number(valueOf(item)) || 0))
  return (
    <ul className={styles.barList}>
      {items.map((item) => {
        const value = Number(valueOf(item)) || 0
        return (
          <li key={labelOf(item)}>
            <div className={styles.barListRow}>
              <span className="text-truncate">
                {iconOf && <i className={`bi ${iconOf(item)} me-2 text-primary`} aria-hidden="true" />}
                {labelOf(item)}
              </span>
              <strong>{formatValue(value)}</strong>
            </div>
            <div className={styles.barListTrack} role="img" aria-label={`${labelOf(item)}: ${formatValue(value)}`}>
              <span
                className={`${styles.barListFill} ${styles[tone]}`}
                style={{ width: `${best > 0 ? (value / best) * 100 : 0}%` }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
