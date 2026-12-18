// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 11: CSV export of the admin lists, done in the BROWSER (no backend
// route): the rows are fetched page by page from the normal list API, turned
// into CSV text, and saved through a Blob + a temporary link.

// One cell: quoted when it holds a comma, a quote or a line break, with "
// doubled (RFC 4180). A cell starting with = + - @ is prefixed with ' so
// Excel does not run it as a formula (CSV injection).
export function csvCell(value) {
  if (value === null || value === undefined) return ''
  let text = String(value)
  if (/^[=+\-@]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

// columns = [{ label: 'Name', value: (row) => row.name }]
export function toCsv(rows, columns) {
  const header = columns.map((column) => csvCell(column.label)).join(',')
  const lines = rows.map((row) => columns.map((column) => csvCell(column.value(row))).join(','))
  return [header, ...lines].join('\r\n')
}

// Saves the text as a .csv file. The BOM (byte order mark, U+FEFF) makes Excel read UTF-8
// (names like "Zeeshan Ḥaider" keep their letters).
export function downloadCsv(fileName, csvText) {
  const blob = new Blob(['\uFEFF', csvText], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

// Every row of a paginated list: asks page 1, 2, 3... (100 rows each, the
// backend's maximum) until the last page, or until `max` rows.
export async function fetchAllPages(fetchPage, { max = 2000 } = {}) {
  const rows = []
  for (let page = 1; ; page += 1) {
    const { data, meta } = await fetchPage({ page, limit: 100 })
    rows.push(...data)
    if (page >= meta.totalPages || rows.length >= max) return rows.slice(0, max)
  }
}

// "hamraah-users-2026-12-18.csv"
export const csvFileName = (what) => `hamraah-${what}-${new Date().toISOString().slice(0, 10)}.csv`
