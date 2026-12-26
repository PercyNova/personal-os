import { useMemo, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { EmptyState, ErrorState, Loading, PageHeader, SectionCard } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import api, { errorMessage } from "@/lib/api"
import { localDate, mixByDimension, monthRange, shiftMonth } from "@/lib/check-ins"
import type { JournalEntry, LifeDimension, Page } from "@/types/api"

type Entry = JournalEntry & { dimension_ids: string[] }
const PROMPTS = {
  proud: "What am I most proud of this month?",
  surprised: "What surprised me about myself?",
  difficult: "What did I do despite finding it difficult?",
  grateful: "What experiences am I grateful for?",
  remember: "What would I like to remember about this month?",
}
const monthName = (month: string, options: Intl.DateTimeFormatOptions = { month: "long", year: "numeric" }) =>
  new Date(`${month}-01T12:00:00`).toLocaleDateString("en-ZA", options)
const dayName = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" })

function useAchievements(start?: string, end?: string, enabled = true) {
  return useQuery({
    queryKey: ["achievements", start, end],
    queryFn: async () => (await api.get<Page<Entry>>("/journal/achievements", { params: { start, end } })).data.data,
    enabled,
  })
}

function AchievementForm({ entry, date, dimensions, onDone }: { entry?: Entry; date: string; dimensions: LifeDimension[]; onDone: (month?: string) => void }) {
  const client = useQueryClient()
  const [title, setTitle] = useState(entry?.title ?? "")
  const [content, setContent] = useState(entry?.content ?? "")
  const [when, setWhen] = useState(entry?.entry_date ?? date)
  const [picked, setPicked] = useState<string[]>(entry?.dimension_ids ?? [])
  const [shared, setShared] = useState(entry?.ai_processing_allowed ?? false)
  const save = useMutation({
    mutationFn: () => {
      const body = { entry_type: "achievement", title: title.trim(), content: content.trim(), entry_date: when, dimension_ids: picked, ai_processing_allowed: shared }
      return entry ? api.patch(`/journal/${entry.id}`, body) : api.post("/journal", body)
    },
    onSuccess: () => { toast.success("Saved"); void client.invalidateQueries(); onDone(when.slice(0, 7)) },
    onError: (e) => toast.error(errorMessage(e)),
  })
  function submit(e: FormEvent) { e.preventDefault(); if (title.trim() && when) save.mutate() }
  return (
    <SectionCard title={entry ? "Edit memory" : "Add achievement"}>
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-sm">Title<Input autoFocus required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="block text-sm">Story (optional)<Textarea value={content} onChange={(e) => setContent(e.target.value)} /></label>
        <label className="block text-sm">Date it happened<Input type="date" required value={when} onChange={(e) => setWhen(e.target.value)} /></label>
        <fieldset>
          <legend className="mb-1 text-sm">Life dimensions (optional)</legend>
          <div className="flex flex-wrap gap-2">
            {dimensions.map((d) => (
              <Button key={d.id} type="button" size="sm" variant={picked.includes(d.id) ? "default" : "outline"} aria-pressed={picked.includes(d.id)}
                onClick={() => setPicked(picked.includes(d.id) ? picked.filter((id) => id !== d.id) : [...picked, d.id])}>{d.name}</Button>
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />Let the AI coach read this one</label>
        <div className="flex gap-2">
          <Button type="submit" disabled={save.isPending || !title.trim()}>Save</Button>
          <Button type="button" variant="ghost" onClick={() => onDone()}>Cancel</Button>
        </div>
      </form>
    </SectionCard>
  )
}

function MemoryCard({ entry, names, actions }: { entry: Entry; names: Map<string, string>; actions?: { edit: () => void; remove: () => void } }) {
  return (
    <li className="bg-card/80 space-y-1 rounded-2xl border p-4">
      <p className="text-muted-foreground text-xs">{actions ? dayName(entry.entry_date) : `${dayName(entry.entry_date)} ${entry.entry_date.slice(0, 4)}`}</p>
      <h3 className="text-base font-medium break-words">{entry.title || "Untitled"}</h3>
      {entry.content ? <p className="text-sm break-words whitespace-pre-wrap">{entry.content}</p> : null}
      {entry.dimension_ids.length ? <p className="text-muted-foreground text-xs">{entry.dimension_ids.map((id) => names.get(id)).filter(Boolean).join(" · ")}</p> : null}
      {actions ? (
        <div className="flex gap-2 pt-1">
          <Button size="sm" variant="ghost" onClick={actions.edit}>Edit</Button>
          <Button size="sm" variant="ghost" onClick={actions.remove}>Delete</Button>
        </div>
      ) : null}
    </li>
  )
}

function Reflection({ month }: { month: string }) {
  const client = useQueryClient()
  const [draft, setDraft] = useState<Record<string, string>>()
  const saved = useQuery({ queryKey: ["reflection", month], queryFn: async () => (await api.get<{ responses: Record<string, string> }>(`/journal/reflections/${month}`)).data.responses })
  const save = useMutation({
    mutationFn: () => api.put(`/journal/reflections/${month}`, { responses: draft ?? {} }),
    onSuccess: async () => { toast.success("Reflection saved"); await client.invalidateQueries({ queryKey: ["reflection", month] }); setDraft(undefined) },
    onError: (e) => toast.error(errorMessage(e)),
  })
  const values = draft ?? saved.data ?? {}
  return (
    <SectionCard title="Monthly reflection" description="Answer any, or none.">
      {saved.isError ? <ErrorState message={errorMessage(saved.error)} retry={() => saved.refetch()} /> : saved.isLoading ? <Loading rows={3} /> : (
        <div className="space-y-3">
          {Object.entries(PROMPTS).map(([key, prompt]) => (
            <label key={key} className="block text-sm">{prompt}<Textarea maxLength={4000} value={values[key] ?? ""} onChange={(e) => setDraft({ ...values, [key]: e.target.value })} /></label>
          ))}
          <Button disabled={!draft || save.isPending} onClick={() => save.mutate()}>Save reflection</Button>
        </div>
      )}
    </SectionCard>
  )
}

function Remember({ names }: { names: Map<string, string> }) {
  const past = useAchievements(undefined, monthRange(shiftMonth(localDate().slice(0, 7), -1)).end)
  const [shown, setShown] = useState(4)
  const mixed = useMemo(() => mixByDimension(past.data ?? []), [past.data])
  if (past.isError) return <ErrorState message={errorMessage(past.error)} retry={() => past.refetch()} />
  if (past.isLoading) return <Loading rows={3} />
  if (!mixed.length) return <EmptyState title="Nothing from earlier months yet" description="Entries you record will be here to return to." />
  return (
    <div className="space-y-3">
      <ul className="grid gap-3 md:grid-cols-2">{mixed.slice(0, shown).map((e) => <MemoryCard key={e.id} entry={e} names={names} />)}</ul>
      {shown < mixed.length ? <Button variant="outline" onClick={() => setShown(shown + 4)}>Show more</Button> : null}
    </div>
  )
}

function Year({ year, setYear, open }: { year: number; setYear: (y: number) => void; open: (month: string) => void }) {
  const entries = useAchievements(`${year}-01-01`, `${year}-12-31`)
  return (
    <SectionCard title="Yearly archive">
      <div className="mb-3 flex items-center justify-between">
        <Button size="sm" variant="outline" aria-label="Previous year" onClick={() => setYear(year - 1)}>‹</Button>
        <strong>{year}</strong>
        <Button size="sm" variant="outline" aria-label="Next year" onClick={() => setYear(year + 1)}>›</Button>
      </div>
      {entries.isError ? <ErrorState message={errorMessage(entries.error)} retry={() => entries.refetch()} /> : entries.isLoading ? <Loading rows={3} /> : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`).map((month) => (
            <Button key={month} variant="outline" className="h-auto flex-col py-3" onClick={() => open(month)}>
              <span>{monthName(month, { month: "short" })}</span>
              <span className="text-muted-foreground text-xs">{entries.data?.filter((e) => e.entry_date.startsWith(month)).length || "–"}</span>
            </Button>
          ))}
        </div>
      )}
    </SectionCard>
  )
}

export function CheckInsPage() {
  const today = localDate()
  const [month, setMonth] = useState(today.slice(0, 7))
  const [view, setView] = useState<"month" | "year" | "remember">("month")
  const [year, setYear] = useState(Number(today.slice(0, 4)))
  const [editing, setEditing] = useState<Entry | "new">()
  const client = useQueryClient()
  const { start, end } = monthRange(month)
  const entries = useAchievements(start, end)
  const dimensions = useQuery({ queryKey: ["dimensions"], queryFn: async () => (await api.get<LifeDimension[]>("/dimensions")).data })
  const names = useMemo(() => new Map((dimensions.data ?? []).map((d) => [d.id, d.name])), [dimensions.data])
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/journal/${id}`),
    onSuccess: () => { toast.success("Deleted"); void client.invalidateQueries() },
    onError: (e) => toast.error(errorMessage(e)),
  })
  const open = (next: string) => { setMonth(next); setView("month"); setEditing(undefined) }
  const count = entries.data?.length ?? 0

  return (
    <div className="space-y-3">
      <PageHeader title="Monthly check-ins" description="Things you did, lived through and want to remember." actions={<Button onClick={() => setEditing("new")}>Add achievement</Button>} />
      <div className="flex flex-wrap gap-2">
        {([["month", "Month"], ["year", "Year"], ["remember", "Remind me what I’ve accomplished"]] as const).map(([key, label]) => (
          <Button key={key} size="sm" variant={view === key ? "secondary" : "ghost"} aria-pressed={view === key} onClick={() => setView(key)}>{label}</Button>
        ))}
      </div>
      {editing ? (
        <AchievementForm key={editing === "new" ? "new" : editing.id} entry={editing === "new" ? undefined : editing} date={month === today.slice(0, 7) ? today : start} dimensions={dimensions.data ?? []}
          onDone={(saved) => { setEditing(undefined); if (saved) setMonth(saved) }} />
      ) : null}
      {view === "remember" ? <Remember names={names} /> : view === "year" ? <Year year={year} setYear={setYear} open={open} /> : (
        <>
          <div className="flex items-center justify-between gap-2">
            <Button size="sm" variant="outline" aria-label="Previous month" onClick={() => open(shiftMonth(month, -1))}>‹</Button>
            <div className="text-center">
              <h2 className="text-lg">{monthName(month)}</h2>
              {entries.data ? <p className="text-muted-foreground text-xs">{count} recorded</p> : null}
            </div>
            <Button size="sm" variant="outline" aria-label="Next month" onClick={() => open(shiftMonth(month, 1))}>›</Button>
          </div>
          {month.endsWith("-12") ? <Button variant="outline" className="w-full" onClick={() => { setYear(Number(month.slice(0, 4))); setView("year") }}>Look back over {month.slice(0, 4)}</Button> : null}
          {entries.isError ? <ErrorState message={errorMessage(entries.error)} retry={() => entries.refetch()} /> : entries.isLoading ? <Loading rows={3} /> : count ? (
            <ul className="space-y-3">
              {entries.data!.map((e) => <MemoryCard key={e.id} entry={e} names={names} actions={{ edit: () => setEditing(e), remove: () => { if (window.confirm(`Delete “${e.title}”?`)) remove.mutate(e.id) } }} />)}
            </ul>
          ) : <EmptyState title="A quiet page" description="Add something whenever you like." />}
          <Reflection key={month} month={month} />
        </>
      )}
    </div>
  )
}
