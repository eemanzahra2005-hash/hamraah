// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// UI round "professional tables": the page sizes a list offers (Rows: 10 /
// 20 / 50). The backend allows up to 100 (PaginationQueryDto @Max(100)).
export const PAGE_SIZES = [10, 20, 50]

// UI round "professional tables": the page buttons of <Pagination>.
// 1 … 4 5 [6] 7 8 … 20: the first, the last, two on each side of the
// current page, and "…" where pages are left out. A gap of ONE page is
// shown as that page (1 2 3, never 1 … 3: the "…" would hide one number).
export function pageList(current, total) {
  const wanted = new Set([1, total])
  for (let page = current - 2; page <= current + 2; page += 1) {
    if (page >= 1 && page <= total) wanted.add(page)
  }
  const sorted = [...wanted].sort((a, b) => a - b)
  const result = []
  for (const page of sorted) {
    const previous = result[result.length - 1]
    if (typeof previous === 'number' && page - previous === 2) result.push(previous + 1)
    else if (typeof previous === 'number' && page - previous > 2) result.push('…')
    result.push(page)
  }
  return result
}
