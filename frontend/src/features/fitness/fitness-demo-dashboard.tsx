import { useMemo, useState } from "react"
import { Activity, CalendarDays, Dumbbell, TrendingUp, RotateCcw } from "lucide-react"
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts"

import { SectionCard, StatCard } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

type Scenario = "balanced" | "inconsistent" | "consistent"
type DemoSession = { week: number; date: string; title: string; volume: number; sets: number; duration: number; exercise: string; load: number }

const WEEKLY_BASE = [2100, 2350, 1980, 2620, 2480, 2810, 2440, 3020, 2890, 3260, 2980, 3510]
const LOAD_BASE = [20, 20, 22.5, 22.5, 25, 25, 25, 27.5, 27.5, 30, 30, 32.5]
const WEEK_LABELS = ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8", "W9", "W10", "W11", "W12"]

function buildDemo(scenario: Scenario): DemoSession[] {
  const sessions: DemoSession[] = []
  const anchor = new Date()
  anchor.setHours(12, 0, 0, 0)
  const offsets = scenario === "inconsistent"
    ? [[1, 4], [2], [0, 5], [2, 5], [1], [0, 3], [2], [1, 4], [0], [2, 5], [1], [0, 3]]
    : scenario === "consistent"
      ? [[0, 2, 5], [0, 2, 5], [0, 2, 5], [0, 2, 5], [0, 2, 5], [0, 2, 5], [0, 2, 5], [0, 2, 5], [0, 2, 5], [0, 2, 5], [0, 2, 5], [0, 2, 5]]
      : [[0, 3, 5], [1, 4], [0, 3], [1, 4, 6], [0, 3, 5], [1, 4], [0, 3, 5], [1, 4], [0, 3, 5], [1, 4, 6], [0, 3], [1, 4, 6]]
  const progression = scenario === "inconsistent" ? 0.62 : scenario === "consistent" ? 1.28 : 1
  offsets.forEach((days, index) => {
    days.forEach((day, sessionIndex) => {
      const date = new Date(anchor)
      date.setDate(anchor.getDate() - ((11 - index) * 7) - (6 - day))
      const base = WEEKLY_BASE[index] * progression
      const fluctuation = [0.94, 1.06, 0.89, 1.1][(index + sessionIndex) % 4]
      const volume = Math.round((base / Math.max(days.length, 1)) * fluctuation)
      sessions.push({
        week: index + 1,
        date: date.toISOString(),
        title: ["Full body A", "Full body B", "Full body C"][(index + sessionIndex) % 3],
        volume,
        sets: 12 + ((index + sessionIndex) % 4) * 2,
        duration: 42 + ((index * 3 + sessionIndex * 7) % 22),
        exercise: ["Chest press", "Leg press", "Lat pulldown"][(index + sessionIndex) % 3],
        load: Number((LOAD_BASE[index] * progression + (sessionIndex % 2 ? 2.5 : 0)).toFixed(1)),
      })
    })
  })
  return sessions.sort((a, b) => b.date.localeCompare(a.date))
}

export function FitnessDemoDashboard() {
  const [scenario, setScenario] = useState<Scenario>("balanced")
  const sessions = useMemo(() => buildDemo(scenario), [scenario])
  const weekly = useMemo(() => WEEK_LABELS.map((week, index) => {
    const rows = sessions.filter((session) => session.week === index + 1)
    return {
      week,
      workouts: rows.length,
      volume: rows.reduce((sum, row) => sum + row.volume, 0),
      averageDuration: rows.length ? Math.round(rows.reduce((sum, row) => sum + row.duration, 0) / rows.length) : 0,
      chestPress: Number((LOAD_BASE[index] * (scenario === "inconsistent" ? 0.62 : scenario === "consistent" ? 1.28 : 1)).toFixed(1)),
    }
  }), [sessions, scenario])
  const totalVolume = sessions.reduce((sum, row) => sum + row.volume, 0)
  const averageWorkouts = sessions.length / 12
  const latest = sessions[0]
  const bestLoad = Math.max(...weekly.map((row) => row.chestPress))
  const scenarioDescription = scenario === "balanced"
    ? "A realistic beginner pattern: usually 2–3 sessions a week, occasional missed days, and gradual progress with normal fluctuations."
    : scenario === "inconsistent"
      ? "A stop-start pattern: missed weeks and uneven training volume make progress slower and less predictable."
      : "A highly consistent pattern: three sessions most weeks and a smoother increase in training capacity."

  return (
    <div className="space-y-4">
      <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3 sm:p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2"><span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">DEMO DATA</span><span className="text-xs text-muted-foreground">12-week preview · fictional records</span></div>
          <p className="mt-2 text-sm text-foreground">{scenarioDescription}</p>
          <p className="mt-1 text-xs text-muted-foreground">This preview is generated in the browser. It does not create, change or mix with your saved workouts.</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Select value={scenario} onValueChange={(value) => setScenario(value as Scenario)}>
            <SelectTrigger className="w-48 bg-background"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="balanced">Realistic fluctuations</SelectItem>
              <SelectItem value="inconsistent">Inconsistent routine</SelectItem>
              <SelectItem value="consistent">Very consistent</SelectItem>
            </SelectContent>
          </Select>
          <Button type="button" variant="outline" size="icon" aria-label="Reset demo scenario" onClick={() => setScenario("balanced")}><RotateCcw className="size-4" /></Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <StatCard label="Workouts completed" value={sessions.length} hint="Across the 12-week sample" />
        <StatCard label="Average frequency" value={`${averageWorkouts.toFixed(1)} / week`} hint="Sessions per week" />
        <StatCard label="Total training volume" value={`${Math.round(totalVolume).toLocaleString()} kg`} hint="Sets × reps × load, sample period" />
        <StatCard label="Best chest-press load" value={`${bestLoad} kg`} hint="Illustrative progression, not a target" />
      </div>

      <div className="grid min-w-0 gap-3 sm:gap-4 xl:grid-cols-[1.5fr_1fr]">
        <SectionCard title="Training volume" description="Total lifted volume by week. Small dips and plateaus are normal.">
          <div className="h-52 w-full sm:h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weekly} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs><linearGradient id="demoVolumeFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.28} /><stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.02} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="week" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={48} />
                <Tooltip formatter={(value) => [`${Number(value).toLocaleString()} kg`, "Volume"]} />
                <Area type="monotone" dataKey="volume" stroke="hsl(var(--primary))" fill="url(#demoVolumeFill)" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
        <SectionCard title="Weekly consistency" description="How many sessions happened each week.">
          <div className="h-52 w-full sm:h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekly} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="week" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} domain={[0, 4]} tickLine={false} axisLine={false} />
                <Tooltip formatter={(value) => [value, "Workouts"]} />
                <Bar dataKey="workouts" fill="hsl(var(--primary))" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      <div className="grid min-w-0 gap-3 sm:gap-4 xl:grid-cols-[1.5fr_1fr]">
        <SectionCard title="Strength progression" description="Example chest-press working load across the sample period.">
          <div className="h-48 w-full sm:h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weekly} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="week" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={42} />
                <Tooltip formatter={(value) => [`${value} kg`, "Working load"]} />
                <Line type="monotone" dataKey="chestPress" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
        <SectionCard title="Training snapshot" description="Averages and recent activity from the sample.">
          <div className="divide-y">
            <div className="flex items-center justify-between py-3"><span className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays className="size-4" />Average session length</span><strong className="tabular-nums">{Math.round(sessions.reduce((sum, row) => sum + row.duration, 0) / Math.max(sessions.length, 1))} min</strong></div>
            <div className="flex items-center justify-between py-3"><span className="flex items-center gap-2 text-sm text-muted-foreground"><Dumbbell className="size-4" />Average sets per session</span><strong className="tabular-nums">{(sessions.reduce((sum, row) => sum + row.sets, 0) / Math.max(sessions.length, 1)).toFixed(1)}</strong></div>
            <div className="flex items-center justify-between py-3"><span className="flex items-center gap-2 text-sm text-muted-foreground"><TrendingUp className="size-4" />Latest session</span><strong className="text-right text-sm">{latest ? new Date(latest.date).toLocaleDateString() : "—"}</strong></div>
            <div className="flex items-center justify-between py-3"><span className="flex items-center gap-2 text-sm text-muted-foreground"><Activity className="size-4" />Latest workout</span><strong className="text-sm">{latest?.title ?? "—"}</strong></div>
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Sample workout history" description="A few recent entries from the generated 12-week timeline.">
        <div className="space-y-2">
          {sessions.slice(0, 6).map((session, index) => (
            <div key={`${session.date}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
              <div><p className="text-sm font-medium">{session.title}</p><p className="text-xs text-muted-foreground">{new Date(session.date).toLocaleDateString()} · {session.exercise} · {session.sets} sets · {session.duration} min</p></div>
              <p className="text-sm font-semibold tabular-nums">{Math.round(session.volume).toLocaleString()} kg</p>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  )
}
