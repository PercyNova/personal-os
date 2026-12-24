import { useEffect, useMemo, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Activity, ArrowDownRight, ArrowUpRight, BookOpen, Compass, Flag, Plus, Target } from "lucide-react"
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from "recharts"
import { Link } from "react-router-dom"
import { toast } from "sonner"

import { EmptyState, ErrorState, Loading, PageHeader, SectionCard, StatCard, StatusBadge } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import api, { errorMessage } from "@/lib/api"
import { formatDate, formatPercent } from "@/lib/format"
import type { Assessment, Goal, HabitWithStats, LifeDimension, Page } from "@/types/api"

const isActiveGoal = (goal: Goal) => ["active", "planned"].includes(goal.status)

export function DimensionsPage() {
  const queryClient = useQueryClient()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [score, setScore] = useState("5")
  const [unit, setUnit] = useState("1–10 self-rating")
  const [notes, setNotes] = useState("")
  const [periodStart, setPeriodStart] = useState("")
  const [periodEnd, setPeriodEnd] = useState("")

  const dimensions = useQuery({ queryKey: ["dimensions"], queryFn: async () => (await api.get<LifeDimension[]>("/dimensions")).data })
  const goals = useQuery({ queryKey: ["goals"], queryFn: async () => (await api.get<Page<Goal>>("/goals")).data })
  const habits = useQuery({ queryKey: ["habits", "dimension-overview"], queryFn: async () => (await api.get<Page<HabitWithStats>>("/habits?window_days=30")).data })
  const history = useQuery({
    queryKey: ["dimension-assessments", dimensions.data?.map((item) => item.code).join(",")],
    enabled: Boolean(dimensions.data?.length),
    queryFn: async () => {
      const pairs = await Promise.all((dimensions.data ?? []).map(async (item) => {
        const result = (await api.get<Page<Assessment>>(`/dimensions/${item.code}/assessments?include_superseded=true`)).data
        return [item.id, result.data] as const
      }))
      return Object.fromEntries(pairs) as Record<string, Assessment[]>
    },
  })

  const dimension = dimensions.data?.find((item) => item.id === selectedId) ?? dimensions.data?.[0] ?? null
  useEffect(() => {
    if (dimension && selectedId !== dimension.id) setSelectedId(dimension.id)
  }, [dimension, selectedId])

  const allGoals = goals.data?.data ?? []
  const allHabits = habits.data?.data ?? []
  const activeGoals = allGoals.filter(isActiveGoal)
  const activeHabits = allHabits.filter((item) => item.is_active)
  const assessedCount = (dimensions.data ?? []).filter((item) =>
    (history.data?.[item.id] ?? []).some((entry) => entry.status !== "superseded"),
  ).length
  const rows = useMemo(() => (dimensions.data ?? []).map((item) => {
    const records = (history.data?.[item.id] ?? []).filter((entry) => entry.status !== "superseded")
    const current = records[0] ?? null
    const previous = records[1] ?? null
    const delta = current?.score != null && previous?.score != null && current.unit === previous.unit
      ? Number((current.score - previous.score).toFixed(1)) : null
    return {
      ...item, current, delta, historyCount: records.length,
      goals: activeGoals.filter((goal) => goal.dimension_id === item.id),
      habits: activeHabits.filter((habit) => habit.dimension_id === item.id),
    }
  }), [dimensions.data, history.data, activeGoals, activeHabits])

  const radarData = rows.map((item) => {
    const score = item.current?.score
    const unit = (item.current?.unit ?? "").toLowerCase()
    const isTenPointScale = unit.includes("1–10") || unit.includes("1-10") || unit.includes("0–10") || unit.includes("0-10") || unit.includes("/10") || unit.includes("out of 10")
    return score !== null && score !== undefined && isTenPointScale
      ? { dimension: item.name, score: Math.max(0, Math.min(10, score)), fullMark: 10 }
      : null
  }).filter((item): item is { dimension: string; score: number; fullMark: number } => item !== null)
  const radarExcludedCount = rows.length - radarData.length

  const records = history.data?.[dimension?.id ?? ""] ?? []
  const currentRecords = records.filter((item) => item.status !== "superseded")
  const latest = currentRecords[0] ?? null
  const previous = currentRecords[1] ?? null
  const linkedGoals = allGoals.filter((item) => item.dimension_id === dimension?.id)
  const linkedHabits = activeHabits.filter((item) => item.dimension_id === dimension?.id)

  const saveAssessment = useMutation({
    mutationFn: async () => (await api.post<Assessment>("/assessments", {
      dimension_id: dimension?.id, assessment_type: "numeric", score: Number(score),
      unit: unit.trim(), qualitative_notes: notes.trim() || null,
      period_start: periodStart || null, period_end: periodEnd || null,
    })).data,
    onSuccess: () => {
      toast.success("Assessment recorded")
      setNotes(""); setShowForm(false)
      queryClient.invalidateQueries({ queryKey: ["dimension-assessments"] })
      queryClient.invalidateQueries({ queryKey: ["dashboard"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!dimension || !unit.trim()) return
    if (periodStart && periodEnd && periodStart > periodEnd) {
      toast.error("The period end must be on or after the start date.")
      return
    }
    saveAssessment.mutate()
  }

  return (
    <div className="space-y-4 sm:space-y-4">
      <PageHeader title="Life Dimensions" description="A living picture of the areas that make up your life. Notice patterns, choose where to invest attention, and track what changes."
        actions={<Button asChild variant="outline" size="sm"><Link to="/reviews"><BookOpen className="mr-2 size-4" />Life review</Link></Button>} />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <StatCard label="Assessed" value={`${assessedCount}/${dimensions.data?.length ?? 8}`} hint="Dimensions with a current baseline" />
        <StatCard label="Active goals" value={String(activeGoals.length)} hint={`${new Set(activeGoals.map((item) => item.dimension_id).filter(Boolean)).size} areas supported`} />
        <StatCard label="Active habits" value={String(activeHabits.length)} hint={`${new Set(activeHabits.map((item) => item.dimension_id).filter(Boolean)).size} areas supported`} />
        <StatCard label="Not yet assessed" value={String(Math.max(0, (dimensions.data?.length ?? 0) - assessedCount))} hint="Areas to explore" />
      </div>

      {dimensions.isLoading ? <Loading rows={4} /> : null}
      {dimensions.error ? <ErrorState message={errorMessage(dimensions.error)} retry={() => dimensions.refetch()} /> : null}

      {dimensions.data?.length ? <>
        <SectionCard title="Life balance" description="A snapshot of your latest comparable 0–10 self-assessments across every life dimension.">
          {radarData.length >= 3 ? (
            <div className="h-[300px] w-full sm:h-[360px]" role="img" aria-label="Radar chart showing latest life dimension assessment scores out of ten">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} outerRadius="70%">
                  <PolarGrid stroke="var(--border)" strokeOpacity={0.9} />
                  <PolarAngleAxis
                    dataKey="dimension"
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontWeight: 500 }}
                    tickLine={false}
                    axisLine={{ stroke: "var(--border)" }}
                  />
                  <PolarRadiusAxis
                    angle={90}
                    domain={[0, 10]}
                    tickCount={6}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Radar
                    name="Latest score"
                    dataKey="score"
                    stroke="var(--primary)"
                    strokeWidth={2.5}
                    strokeOpacity={0.95}
                    fill="var(--primary)"
                    fillOpacity={0.2}
                    dot={{ r: 3, fill: "var(--primary)", stroke: "var(--card)", strokeWidth: 1.5 }}
                    activeDot={{ r: 5, fill: "var(--primary)", stroke: "var(--card)", strokeWidth: 2 }}
                    isAnimationActive={false}
                  />
                  <Tooltip
                    cursor={false}
                    formatter={(value) => [String(value) + "/10", "Latest score"]}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--border)",
                      backgroundColor: "var(--card)",
                      color: "var(--foreground)",
                      boxShadow: "0 8px 24px -12px color-mix(in oklab, var(--foreground) 35%, transparent)",
                      padding: "8px 12px",
                    }}
                    labelStyle={{ color: "var(--foreground)", fontWeight: 600, marginBottom: 4 }}
                    itemStyle={{ color: "var(--muted-foreground)", fontSize: 12 }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="rounded-lg bg-muted/40 p-5 text-sm text-muted-foreground">
              Record comparable 0–10 assessments for at least three dimensions to reveal your life-balance chart.
            </div>
          )}
          {radarExcludedCount > 0 ? <p className="mt-2 text-xs text-muted-foreground">{radarExcludedCount} dimension(s) are not plotted because they have no latest score on a recognised 0–10 scale. Their scores remain visible below.</p> : null}
        </SectionCard>

        <SectionCard title="Your life at a glance" description="Scores stay in their original scales. They are not averaged into one misleading life score.">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            {rows.map((item) => (
              <button key={item.id} type="button" onClick={() => { setSelectedId(item.id); setShowForm(false) }}
                className={`min-w-0 rounded-xl border p-3 text-left transition-colors hover:bg-accent/50 sm:p-4 ${dimension?.id === item.id ? "border-primary/50 bg-primary/5 ring-1 ring-primary/15" : "border-border/70 bg-card/50"}`}>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-muted-foreground font-mono text-[10px] tracking-wider">{item.code}</span>
                  {item.delta !== null ? <span className={`flex items-center text-[11px] tabular-nums ${item.delta > 0 ? "text-[var(--success)]" : item.delta < 0 ? "text-[var(--warning)]" : "text-muted-foreground"}`}>
                    {item.delta > 0 ? <ArrowUpRight className="size-3" /> : item.delta < 0 ? <ArrowDownRight className="size-3" /> : null}{item.delta > 0 ? "+" : ""}{item.delta}
                  </span> : <span className="text-muted-foreground text-[10px]">—</span>}
                </div>
                <p className="mt-2 min-h-9 line-clamp-2 text-sm font-semibold leading-tight">{item.name}</p>
                <p className="mt-2 text-xl font-semibold tabular-nums sm:text-2xl">{item.current?.score ?? "—"}</p>
                <p className="text-muted-foreground mt-0.5 truncate text-[10px]">{item.current?.unit ?? "Needs a baseline"}</p>
                <div className="text-muted-foreground mt-3 flex gap-2 text-[10px]"><span>{item.goals.length} goals</span><span>·</span><span>{item.habits.length} habits</span></div>
                <div className="bg-muted mt-3 h-1 overflow-hidden rounded-full"><div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.min(100, item.historyCount * 20)}%` }} /></div>
              </button>
            ))}
          </div>
        </SectionCard>

        {dimension ? <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]">
          <div className="space-y-4">
            <SectionCard title={dimension.name} description={dimension.description}
              actions={<span className="rounded-full bg-muted px-2.5 py-1 font-mono text-[10px]">{dimension.code}</span>}>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-muted/50 p-3"><p className="text-muted-foreground text-xs">Latest position</p><p className="mt-1 text-2xl font-semibold tabular-nums">{latest?.score ?? "—"}</p><p className="text-muted-foreground mt-1 text-[11px]">{latest?.unit ?? "No assessment yet"}</p></div>
                <div className="rounded-xl bg-muted/50 p-3"><p className="text-muted-foreground text-xs">Change from previous</p><p className="mt-1 text-2xl font-semibold tabular-nums">{latest && previous && latest.score !== null && previous.score !== null && latest.unit === previous.unit ? `${latest.score - previous.score > 0 ? "+" : ""}${Number((latest.score - previous.score).toFixed(1))}` : "—"}</p><p className="text-muted-foreground mt-1 text-[11px]">{previous ? `Compared with ${formatDate(previous.created_at)}` : "Record another assessment to compare"}</p></div>
              </div>
              {latest?.qualitative_notes ? <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed">{latest.qualitative_notes}</p> : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setShowForm((value) => !value)}><Plus className="mr-2 size-4" />{showForm ? "Close form" : "Record assessment"}</Button>
                <Button asChild size="sm" variant="outline"><Link to="/goals"><Flag className="mr-2 size-4" />Goals</Link></Button>
                <Button asChild size="sm" variant="outline"><Link to="/habits"><Activity className="mr-2 size-4" />Habits</Link></Button>
              </div>
            </SectionCard>

            {showForm ? <SectionCard title="New assessment" description="Use the same scale each time to make comparisons meaningful.">
              <form onSubmit={submit} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label htmlFor="dimension-score">Score</Label><Input id="dimension-score" type="number" min="0" max="10" step="0.5" required value={score} onChange={(event) => setScore(event.target.value)} /></div>
                  <div className="space-y-1.5"><Label htmlFor="dimension-unit">Scale / unit</Label><Input id="dimension-unit" required value={unit} onChange={(event) => setUnit(event.target.value)} /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label htmlFor="period-start">Period start</Label><Input id="period-start" type="date" value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} /></div>
                  <div className="space-y-1.5"><Label htmlFor="period-end">Period end</Label><Input id="period-end" type="date" value={periodEnd} onChange={(event) => setPeriodEnd(event.target.value)} /></div>
                </div>
                <div className="space-y-1.5"><Label htmlFor="dimension-notes">Evidence and reflection</Label><Textarea id="dimension-notes" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="What is going well? What has been difficult? What supports this score?" /></div>
                <div className="flex flex-wrap gap-2"><Button type="submit" disabled={saveAssessment.isPending}>{saveAssessment.isPending ? "Saving…" : "Save assessment"}</Button><Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button></div>
              </form>
            </SectionCard> : null}

            <SectionCard title="Assessment timeline" description="A record of how this area changes. Corrected records remain available below.">
              {history.isLoading ? <Loading rows={3} /> : null}
              {currentRecords.length === 0 ? <EmptyState title="Start with a baseline" description="Record where this area stands today, then revisit it as your life changes." /> : <div className="space-y-0">
                {currentRecords.map((item, index) => <div key={item.id} className="flex gap-3 border-b border-border/60 py-3 last:border-0">
                  <div className="flex w-7 shrink-0 flex-col items-center"><span className={`mt-1 size-2.5 rounded-full ${index === 0 ? "bg-primary" : "bg-muted-foreground/40"}`} />{index < currentRecords.length - 1 ? <span className="mt-1 w-px flex-1 bg-border" /> : null}</div>
                  <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-medium">{formatDate(item.created_at)}</span><span className="text-sm font-semibold tabular-nums">{item.score ?? "—"} {item.unit ?? ""}</span></div>
                    {item.period_start || item.period_end ? <p className="text-muted-foreground mt-1 text-xs">Period: {formatDate(item.period_start)} – {formatDate(item.period_end)}</p> : null}
                    {item.qualitative_notes ? <p className="text-muted-foreground mt-2 whitespace-pre-wrap text-sm">{item.qualitative_notes}</p> : null}</div>
                </div>)}
              </div>}
              {records.some((item) => item.status === "superseded") ? <details className="mt-3 rounded-lg border p-3"><summary className="cursor-pointer text-xs font-medium text-muted-foreground">Show corrected / superseded records</summary><div className="mt-3 space-y-2">{records.filter((item) => item.status === "superseded").map((item) => <div key={item.id} className="flex flex-wrap items-center gap-2 text-xs"><StatusBadge status={item.status} /><span>{formatDate(item.created_at)}</span><span className="text-muted-foreground">{item.score ?? "—"} {item.unit} · {item.supersede_reason}</span></div>)}</div></details> : null}
            </SectionCard>
          </div>

          <div className="space-y-4">
            <SectionCard title="Supporting this area" description="The goals and habits connected to this dimension.">
              <div className="space-y-4">
                <div><div className="mb-2 flex items-center justify-between"><p className="text-sm font-medium">Goals</p><span className="text-muted-foreground text-xs">{linkedGoals.length} total</span></div>
                  {linkedGoals.length ? <div className="space-y-2">{linkedGoals.slice(0, 6).map((goal) => <div key={goal.id} className="flex items-start justify-between gap-2 rounded-lg border border-border/60 p-2.5"><div className="min-w-0"><p className="text-sm font-medium">{goal.title}</p><p className="text-muted-foreground text-xs">{goal.target_date ? `Due ${formatDate(goal.target_date)}` : "No deadline"}</p></div><StatusBadge status={goal.status} /></div>)}</div> : <p className="text-muted-foreground text-xs">No goals linked yet.</p>}
                </div>
                <div className="border-t pt-3"><div className="mb-2 flex items-center justify-between"><p className="text-sm font-medium">Habits</p><span className="text-muted-foreground text-xs">{linkedHabits.length} active</span></div>
                  {linkedHabits.length ? <div className="space-y-2">{linkedHabits.slice(0, 6).map((habit) => <div key={habit.id} className="flex items-center justify-between gap-2 rounded-lg border border-border/60 p-2.5"><span className="min-w-0 truncate text-sm font-medium">{habit.title}</span><span className="shrink-0 text-xs tabular-nums text-muted-foreground">{habit.stats ? formatPercent(habit.stats.adherence_percent) : "—"}</span></div>)}</div> : <p className="text-muted-foreground text-xs">No active habits linked yet.</p>}
                </div>
              </div>
            </SectionCard>
            <SectionCard title="Reflection prompts" description="Turn a score into a useful next step.">
              <div className="space-y-3 text-sm"><div className="flex gap-2"><Compass className="mt-0.5 size-4 shrink-0 text-primary" /><p>What would a healthier version of this area look like in everyday life?</p></div><div className="flex gap-2"><Target className="mt-0.5 size-4 shrink-0 text-primary" /><p>What one measurable change would make the biggest difference?</p></div><div className="flex gap-2"><Activity className="mt-0.5 size-4 shrink-0 text-primary" /><p>What evidence would tell you that things are improving?</p></div></div>
            </SectionCard>
            <SectionCard title="What this includes" description="A reminder of the scope of this dimension.">
              <p className="text-sm leading-relaxed">{dimension.description}</p><div className="mt-3 flex flex-wrap gap-1.5">{dimension.default_categories.map((category) => <span key={category} className="rounded-full bg-muted px-2.5 py-1 text-xs">{category}</span>)}</div>
            </SectionCard>
          </div>
        </div> : null}
      </> : null}
    </div>
  )
}
