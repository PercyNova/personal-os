const pad = (n: number) => String(n).padStart(2, "0")

/** Local calendar date, so late evenings are not filed under another day. */
export const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function shiftMonth(month: string, by: number) {
  const [y, m] = month.split("-").map(Number)
  return localDate(new Date(y, m - 1 + by, 1)).slice(0, 7)
}

export function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number)
  return { start: `${month}-01`, end: localDate(new Date(y, m, 0)) }
}

/** Shuffle, then take turns between life dimensions so the list is varied. */
export function mixByDimension<T extends { dimension_ids: string[] }>(items: T[], random = Math.random): T[] {
  const groups = new Map<string, T[]>()
  for (const item of [...items].sort(() => random() - 0.5)) {
    const key = item.dimension_ids[0] ?? ""
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  const mixed: T[] = []
  while (mixed.length < items.length) {
    for (const group of groups.values()) {
      const next = group.shift()
      if (next) mixed.push(next)
    }
  }
  return mixed
}
