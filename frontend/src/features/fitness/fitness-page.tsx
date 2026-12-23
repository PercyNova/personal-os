import { useMemo, useState, type ChangeEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Activity, BarChart3, CalendarDays, FileUp, RotateCcw, Footprints } from "lucide-react"
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts"
import { toast } from "sonner"

import { EmptyState, ErrorState, Loading, PageHeader, SectionCard, StatCard } from "@/components/common"
import { Button } from "@/components/ui/button"
import { FitnessDemoDashboard } from "@/features/fitness/fitness-demo-dashboard"
import { parseHevyCsv } from "@/features/fitness/hevy-csv"
import api, { errorMessage } from "@/lib/api"
import type { HealthMetric, HevyImportResult, HevyImportSession, Page, WorkoutSession } from "@/types/api"

function weekStart(value: string): Date {
  const date = new Date(value)
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  return date
}

function weekKey(value: string): string {
  return weekStart(value).toISOString().slice(0, 10)
}

function shortWeek(value: string): string {
  return weekStart(value).toLocaleDateString(undefined, { day: "numeric", month: "short" })
}

export function FitnessPage() {
  const queryClient = useQueryClient()
  const [previewMode, setPreviewMode] = useState(false)
  const [showGraphs, setShowGraphs] = useState(false)
  const [fileName, setFileName] = useState("")
  const [preview, setPreview] = useState<HevyImportSession[] | null>(null)
  const [setCount, setSetCount] = useState(0)

  const sessions = useQuery({
    queryKey: ["fitness-sessions"],
    queryFn: async () => (await api.get<Page<WorkoutSession>>("/fitness/sessions", { params: { limit: 100 } })).data,
    enabled: !previewMode,
  })
  const steps = useQuery({
    queryKey: ["health-metrics", "steps"],
    queryFn: async () => (await api.get<HealthMetric[]>("/health/metrics", { params: { metric_type: "steps", limit: 500 } })).data,
    enabled: !previewMode,
  })

  const importWorkouts = useMutation({
    mutationFn: async (items: HevyImportSession[]) =>
      (await api.post<HevyImportResult>("/fitness/sessions/import/hevy", { sessions: items })).data,
    onSuccess: (result) => {
      toast.success(`Imported ${result.imported_count} workouts; ${result.duplicate_count} duplicates skipped.`)
      setPreview(null)
      setFileName("")
      setSetCount(0)
      queryClient.invalidateQueries({ queryKey: ["fitness-sessions"] })
      queryClient.invalidateQueries({ queryKey: ["health-overview"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const workoutData = sessions.data?.data ?? []
  const stepData = steps.data ?? []
  const totalWorkouts = sessions.data?.count ?? 0
  const totalVolume = useMemo(
    () => workoutData.reduce((sum, item) => sum + item.total_volume_kg, 0),
    [workoutData],
  )
  const totalSets = useMemo(() => workoutData.reduce((sum, item) => sum + item.sets.length, 0), [workoutData])
  const durationSessions = workoutData.filter((item) => item.duration_minutes !== null)
  const averageDuration = durationSessions.length
    ? Math.round(durationSessions.reduce((sum, item) => sum + (item.duration_minutes ?? 0), 0) / durationSessions.length)
    : null

  const exerciseStats = useMemo(() => {
    const grouped = new Map<string, { name: string; sets: number; bestLoad: number }>()
    workoutData.forEach((session) => session.sets.forEach((set) => {
      const current = grouped.get(set.exercise_slug) ?? { name: set.exercise_name, sets: 0, bestLoad: 0 }
      current.sets += 1
      if (set.weight_kg > current.bestLoad) current.bestLoad = set.weight_kg
      grouped.set(set.exercise_slug, current)
    }))
    return [...grouped.values()].sort((a, b) => b.sets - a.sets).slice(0, 5)
  }, [workoutData])

  const weeklyWorkouts = useMemo(() => {
    const buckets = new Map<string, { week: string; workouts: number; volume: number }>()
    workoutData.forEach((session) => {
      const key = weekKey(session.performed_at)
      const row = buckets.get(key) ?? { week: shortWeek(session.performed_at), workouts: 0, volume: 0 }
      row.workouts += 1
      row.volume += session.total_volume_kg
      buckets.set(key, row)
    })
    return [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-12).map(([, value]) => value)
  }, [workoutData])

  const stepSummary = useMemo(() => {
    const daily = new Map<string, HealthMetric>()
    stepData.forEach((row) => {
      const date = new Date(row.recorded_at).toLocaleDateString()
      const previous = daily.get(date)
      if (!previous || row.recorded_at > previous.recorded_at) daily.set(date, row)
    })
    const sorted = [...daily.values()].sort((a, b) => a.recorded_at.localeCompare(b.recorded_at))
    const average = sorted.length ? Math.round(sorted.reduce((sum, row) => sum + row.value, 0) / sorted.length) : null
    const best = sorted.reduce<HealthMetric | null>((current, row) => !current || row.value > current.value ? row : current, null)
    const buckets = new Map<string, { week: string; average: number; days: number }>()
    sorted.forEach((row) => {
      const key = weekKey(row.recorded_at)
      const bucket = buckets.get(key) ?? { week: shortWeek(row.recorded_at), average: 0, days: 0 }
      bucket.average += row.value
      bucket.days += 1
      buckets.set(key, bucket)
    })
    const weekly = [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-12).map(([, bucket]) => ({
      week: bucket.week,
      average: Math.round(bucket.average / bucket.days),
    }))
    return { average, best, weekly, entries: sorted.length }
  }, [stepData])

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const parsed = parseHevyCsv(await file.text())
      setFileName(file.name)
      setPreview(parsed.sessions)
      setSetCount(parsed.setCount)
      toast.success(`Ready to review ${parsed.sessions.length} workouts.`)
    } catch (error) {
      setPreview(null)
      toast.error(error instanceof Error ? error.message : "Could not read this CSV.")
    }
    event.target.value = ""
  }

  return (
    <>
      <PageHeader
        title="Fitness"
        description="Hevy is your workout log. Import its CSV export here to keep your training history, averages and progress trends together."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant={showGraphs ? "default" : "outline"} onClick={() => setShowGraphs((value) => !value)}>
              <BarChart3 className="mr-2 size-4" />{showGraphs ? "Hide graphs" : "View graphs & trends"}
            </Button>
            <Button type="button" variant={previewMode ? "default" : "outline"} onClick={() => setPreviewMode((value) => !value)}>
              {previewMode ? "Return to my data" : "Preview 12 weeks"}
            </Button>
          </div>
        }
      />
      {previewMode ? <FitnessDemoDashboard /> : (
        <>
          {sessions.isLoading ? <Loading rows={2} /> : null}
          {sessions.error ? <ErrorState message={errorMessage(sessions.error)} retry={() => sessions.refetch()} /> : null}
          <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
            <StatCard label="Workouts" value={totalWorkouts} hint="Sessions currently loaded from your history" />
            <StatCard label="Average session" value={averageDuration === null ? "—" : `${averageDuration} min`} hint="Average where Hevy supplied a duration" />
            <StatCard label="Sets completed" value={totalSets.toLocaleString()} hint="Across the sessions currently loaded" />
            <StatCard label="Training volume" value={`${Math.round(totalVolume).toLocaleString()} kg`} hint="Reps × load from weighted sets; bodyweight/cardio excluded" />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-3">
            <StatCard label="Average workouts per week" value={weeklyWorkouts.length ? (weeklyWorkouts.reduce((sum, row) => sum + row.workouts, 0) / weeklyWorkouts.length).toFixed(1) : "—"} hint="Average across weeks represented in the loaded history" />
            <StatCard label="Average daily steps" value={stepSummary.average === null ? "—" : Math.round(stepSummary.average).toLocaleString()} hint={stepSummary.entries ? `Based on ${stepSummary.entries} recorded day(s)` : "Add step records in Health to start tracking"} />
            <StatCard label="Best recorded step day" value={stepSummary.best ? Math.round(stepSummary.best.value).toLocaleString() : "—"} hint={stepSummary.best ? new Date(stepSummary.best.recorded_at).toLocaleDateString() : "No step records yet"} />
          </div>

          {showGraphs ? (
            <div className="space-y-4">
              <div className="grid min-w-0 gap-3 sm:gap-4 xl:grid-cols-2">
                <SectionCard title="Weekly training volume" description="Total lifted volume by week. Compare the direction over time, not one isolated week.">
                  {weeklyWorkouts.length ? <div className="h-52 w-full sm:h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={weeklyWorkouts} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <defs><linearGradient id="fitnessVolumeFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.28} /><stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.02} /></linearGradient></defs>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                        <XAxis dataKey="week" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
                        <YAxis tickLine={false} axisLine={false} width={48} />
                        <Tooltip formatter={(value) => [`${Number(value).toLocaleString()} kg`, "Volume"]} />
                        <Area type="monotone" dataKey="volume" stroke="hsl(var(--primary))" fill="url(#fitnessVolumeFill)" strokeWidth={2.5} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div> : <EmptyState title="Not enough workout data" description="Import Hevy workouts to build a weekly volume trend." />}
                </SectionCard>
                <SectionCard title="Weekly workout frequency" description="How many training sessions you completed each week.">
                  {weeklyWorkouts.length ? <div className="h-52 w-full sm:h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={weeklyWorkouts} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                        <XAxis dataKey="week" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
                        <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                        <Tooltip />
                        <Bar dataKey="workouts" name="Workouts" fill="hsl(var(--primary))" radius={[5, 5, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div> : <EmptyState title="No training frequency yet" description="Your weekly workout count will appear after importing sessions." />}
                </SectionCard>
              </div>
              <SectionCard title="Step trends" description="Average steps per recorded day in each week. Missing days are not treated as zero.">
                {steps.isLoading ? <Loading rows={1} /> : stepSummary.weekly.length ? <div className="h-52 w-full sm:h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={stepSummary.weekly} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="week" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
                      <YAxis tickLine={false} axisLine={false} width={52} />
                      <Tooltip formatter={(value) => [Number(value).toLocaleString(), "Average steps"]} />
                      <Line type="monotone" dataKey="average" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div> : <EmptyState title="No step history yet" description="Record daily steps in Health. They will appear here as averages and weekly trends." />}
              </SectionCard>
            </div>
          ) : null}

          <div className="grid min-w-0 gap-3 sm:gap-4 xl:grid-cols-2">
            <SectionCard title="Most-trained exercises" description="Ranked by the number of recorded sets in the loaded workout history.">
              {exerciseStats.length ? <div className="divide-y">
                {exerciseStats.map((item) => (
                  <div key={item.name} className="flex items-center justify-between gap-3 py-3">
                    <div><p className="text-sm font-medium">{item.name}</p><p className="text-xs text-muted-foreground">{item.sets} sets recorded</p></div>
                    <p className="text-sm font-semibold tabular-nums">{item.bestLoad > 0 ? `${item.bestLoad} kg best recorded load` : "Bodyweight / unweighted"}</p>
                  </div>
                ))}
              </div> : <EmptyState title="Exercise breakdown will appear here" description="Import your Hevy workout history to see which exercises you train most often." />}
            </SectionCard>
            <SectionCard title="Steps overview" description="Step data is separate from Hevy workouts and can be recorded in Health.">
              {steps.isLoading ? <Loading rows={2} /> : (
                <div className="divide-y">
                  <div className="flex items-center justify-between gap-3 py-3"><span className="flex items-center gap-2 text-sm text-muted-foreground"><Footprints className="size-4" />Average recorded day</span><strong className="tabular-nums">{stepSummary.average === null ? "—" : Math.round(stepSummary.average).toLocaleString()}</strong></div>
                  <div className="flex items-center justify-between gap-3 py-3"><span className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays className="size-4" />Days with step records</span><strong className="tabular-nums">{stepSummary.entries}</strong></div>
                  <div className="flex items-center justify-between gap-3 py-3"><span className="flex items-center gap-2 text-sm text-muted-foreground"><Activity className="size-4" />Highest recorded day</span><strong className="tabular-nums">{stepSummary.best ? Math.round(stepSummary.best.value).toLocaleString() : "—"}</strong></div>
                </div>
              )}
              <p className="mt-2 text-xs text-muted-foreground">To add steps, open Health → Log a health measurement → Steps. Apple Health syncing can replace manual entry when that integration is added.</p>
            </SectionCard>
          </div>

          <SectionCard title="Import from Hevy" description="Export your workouts from Hevy, then upload the CSV here. Repeat the export whenever you want to refresh your Personal OS training history.">
            <div className="space-y-3">
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                <li>In Hevy, open Profile → Settings → Export & Import Data.</li>
                <li>Choose Export Data → Export Workouts.</li>
                <li>Upload the downloaded CSV below.</li>
              </ol>
              <div className="rounded-xl border border-dashed p-4">
                <label htmlFor="hevy-csv" className="mb-2 block text-sm font-medium">Hevy workout CSV</label>
                <input id="hevy-csv" type="file" accept=".csv,text/csv" onChange={handleFileChange} className="block w-full cursor-pointer text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-2 file:text-primary-foreground" />
                <p className="mt-2 text-xs text-muted-foreground">The CSV is parsed in your browser. Review the grouped workouts before importing them.</p>
              </div>
            </div>
          </SectionCard>

          {preview ? (
            <SectionCard title="Review import" description={`${fileName} · ${preview.length} workouts · ${setCount} sets`}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">Warm-up sets, RPE, bodyweight reps, distance, duration and exercise notes are retained.</p>
                <Button type="button" variant="ghost" size="sm" onClick={() => { setPreview(null); setFileName(""); setSetCount(0) }}><RotateCcw className="mr-2 size-4" />Clear preview</Button>
              </div>
              <div className="mb-4 space-y-2">
                {preview.slice(0, 8).map((item) => (
                  <div key={item.external_id} className="rounded-lg border p-3">
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                      <div><p className="text-sm font-medium">{item.title}</p><p className="text-xs text-muted-foreground">{new Date(item.performed_at).toLocaleString()} · {item.sets.length} sets{item.duration_minutes ? ` · ${item.duration_minutes} min` : ""}</p></div>
                      <p className="text-xs text-muted-foreground">{Array.from(new Set(item.sets.map((set) => set.exercise_name))).join(" · ")}</p>
                    </div>
                  </div>
                ))}
                {preview.length > 8 ? <p className="text-xs text-muted-foreground">And {preview.length - 8} more workouts…</p> : null}
              </div>
              <Button type="button" onClick={() => importWorkouts.mutate(preview)} disabled={importWorkouts.isPending}>
                <FileUp className="mr-2 size-4" />{importWorkouts.isPending ? "Importing…" : `Import ${preview.length} workouts`}
              </Button>
            </SectionCard>
          ) : null}

          <SectionCard title="Recent workouts" description="Imported sessions from your Hevy history.">
            {sessions.isLoading ? <Loading rows={2} /> : null}
            {sessions.error ? <ErrorState message={errorMessage(sessions.error)} retry={() => sessions.refetch()} /> : null}
            {workoutData.length === 0 && !sessions.isLoading ? <EmptyState title="No workouts imported yet" description="Upload your Hevy workout CSV to populate your training history." /> : (
              <div className="space-y-3">
                {workoutData.map((item) => (
                  <div key={item.id} className="min-w-0 rounded-xl border p-3 sm:p-4">
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                      <div><p className="font-medium">{item.title}</p><p className="text-xs text-muted-foreground">{new Date(item.performed_at).toLocaleString()} · {item.sets.length} sets{item.duration_minutes ? ` · ${item.duration_minutes} min` : ""} · {item.source === "hevy" ? "Hevy" : "Manual"}</p></div>
                      <p className="text-sm font-semibold tabular-nums">{Math.round(item.total_volume_kg).toLocaleString()} kg volume</p>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">{Array.from(new Set(item.sets.map((set) => set.exercise_name))).join(" · ")}</p>
                    {item.notes ? <p className="mt-2 text-sm">{item.notes}</p> : null}
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </>
      )}
    </>
  )
}
