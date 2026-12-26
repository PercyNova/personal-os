export const monthKey = (offset = 0, from = new Date()) =>
  new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + offset, 1)).toISOString().slice(0, 7)

/** Months of saving left before the balance reaches the target, or null if never. */
export function monthsToTarget(balance: number, target: number, monthly: number, months: Record<string, string>, recorded: string[] = [], from = new Date()) {
  let saved = balance
  if (saved >= target) return 0
  let count = 0
  for (let offset = 0; offset < 600; offset++) {
    const key = monthKey(offset, from)
    if (recorded.includes(key)) continue
    count++
    saved += Number(months[key] ?? monthly)
    if (saved >= target) return count
  }
  return null
}
