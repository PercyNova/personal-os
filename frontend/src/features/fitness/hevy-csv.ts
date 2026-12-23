import type { HevyImportSession, HevyImportSet } from "@/types/api"

type CsvRow = Record<string, string>

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ""
  let quoted = false

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"'
        i += 1
      } else {
        quoted = !quoted
      }
    } else if (char === "," && !quoted) {
      row.push(cell)
      cell = ""
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i += 1
      row.push(cell)
      if (row.some((value) => value.trim() !== "")) rows.push(row)
      row = []
      cell = ""
    } else {
      cell += char
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    if (row.some((value) => value.trim() !== "")) rows.push(row)
  }
  return rows
}

function parseHevyDate(value: string): Date {
  const match = value.trim().match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4}),\s*(\d{1,2}):(\d{2})$/)
  if (!match) throw new Error(`Unrecognised Hevy date: ${value}`)
  const month = MONTHS[match[2].toLowerCase()]
  if (month === undefined) throw new Error(`Unrecognised month in date: ${value}`)
  return new Date(Number(match[3]), month, Number(match[1]), Number(match[4]), Number(match[5]))
}

function numberOrNull(value: string | undefined): number | null {
  if (!value?.trim()) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function slugify(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "exercise"
}

function stableId(value: string): string {
  let first = 0x811c9dc5
  let second = 0x9e3779b9
  for (let i = 0; i < value.length; i += 1) {
    first = Math.imul(first ^ value.charCodeAt(i), 0x01000193)
    second = Math.imul(second ^ value.charCodeAt(value.length - 1 - i), 0x85ebca6b)
  }
  return `hevy:${(first >>> 0).toString(16).padStart(8, "0")}${(second >>> 0).toString(16).padStart(8, "0")}`
}

export function parseHevyCsv(text: string): { sessions: HevyImportSession[]; setCount: number } {
  const rows = parseCsv(text)
  if (rows.length < 2) throw new Error("The CSV does not contain any workout rows.")

  const headers = rows[0].map((header) => header.trim().replace(/^\uFEFF/, ""))
  const required = ["title", "start_time", "end_time", "exercise_title", "set_index"]
  const missing = required.filter((header) => !headers.includes(header))
  if (missing.length) throw new Error(`This does not look like a Hevy workout export. Missing columns: ${missing.join(", ")}`)

  const grouped = new Map<string, { session: HevyImportSession; counters: Map<string, number> }>()
  let setCount = 0

  for (const values of rows.slice(1)) {
    const record: CsvRow = Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]))
    const title = record.title.trim()
    const exerciseName = record.exercise_title.trim()
    if (!title || !exerciseName) continue

    const started = parseHevyDate(record.start_time)
    const ended = parseHevyDate(record.end_time)
    const startIso = started.toISOString()
    const endIso = ended.toISOString()
    const groupKey = `${title}\u0000${startIso}\u0000${endIso}`

    let group = grouped.get(groupKey)
    if (!group) {
      const elapsedMinutes = Math.round((ended.getTime() - started.getTime()) / 60000)
      group = {
        session: {
          external_id: stableId(groupKey),
          title,
          performed_at: startIso,
          duration_minutes: elapsedMinutes > 0 ? elapsedMinutes : null,
          notes: record.description.trim() || null,
          sets: [],
        },
        counters: new Map(),
      }
      grouped.set(groupKey, group)
    }

    const slug = slugify(exerciseName)
    const setNumber = (group.counters.get(slug) ?? 0) + 1
    group.counters.set(slug, setNumber)
    const reps = numberOrNull(record.reps)
    const distance = numberOrNull(record.distance_km)
    const duration = numberOrNull(record.duration_seconds)
    const rpe = numberOrNull(record.rpe)
    const weight = numberOrNull(record.weight_kg)

    const workoutSet: HevyImportSet = {
      exercise_slug: slug,
      exercise_name: exerciseName,
      set_number: setNumber,
      reps: reps === null ? null : Math.round(reps),
      weight_kg: weight ?? 0,
      rpe,
      distance_km: distance,
      duration_seconds: duration === null ? null : Math.round(duration),
      set_type: record.set_type.trim() || "normal",
      superset_id: record.superset_id.trim() || null,
      exercise_notes: record.exercise_notes.trim() || null,
    }
    if (workoutSet.reps === null && workoutSet.distance_km === null && workoutSet.duration_seconds === null) continue
    group.session.sets.push(workoutSet)
    setCount += 1
  }

  const sessions = [...grouped.values()].map(({ session }) => session).filter((session) => session.sets.length > 0)
  if (!sessions.length) throw new Error("No usable workout sets were found in this CSV.")
  return { sessions, setCount }
}
