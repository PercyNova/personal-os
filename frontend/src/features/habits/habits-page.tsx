import { useMemo, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, Circle, Flame, Plus, SkipForward } from "lucide-react"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { toast } from "sonner"

import { EmptyState, ErrorState, Loading, PageHeader, SectionCard, StatCard } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import api, { errorMessage } from "@/lib/api"
import { formatPercent, today } from "@/lib/format"
import type { HabitWithStats, LifeDimension, Page } from "@/types/api"

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const statusLabel: Record<string, string> = {
  completed: "Done",
  partial: "Partial",
  skipped: "Skipped",
  missed: "Missed",
}

export function HabitsPage() {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState("")
  const [scheduleType, setScheduleType] = useState("daily")
  const [dimensionId, setDimensionId] = useState("")
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4])
  const [skipFor, setSkipFor] = useState<string | null>(null)
  const [skipReason, setSkipReason] = useState("Not practical today")
  const [showCreate, setShowCreate] = useState(false)
  const [selectedDimension, setSelectedDimension] = useState("all")

  const habits = useQuery({
    queryKey: ["habits", "dashboard"],
    queryFn: async () => (await api.get<Page<HabitWithStats>>("/habits?window_days=7")).data,
  })
  const longRange = useQuery({
    queryKey: ["habits", "dimension-analytics", 90],
    queryFn: async () => (await api.get<Page<HabitWithStats>>("/habits?window_days=90")).data,
  })
  const todayHabits = useQuery({
    queryKey: ["habits", "today"],
    queryFn: async () => (await api.get<HabitWithStats[]>("/habits/today")).data,
  })
  const dimensions = useQuery({
    queryKey: ["dimensions"],
    queryFn: async () => (await api.get<LifeDimension[]>("/dimensions")).data,
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["habits"] })
    queryClient.invalidateQueries({ queryKey: ["dashboard"] })
  }

  const log = useMutation({
    mutationFn: async ({ habitId, status, reason }: { habitId: string; status: string; reason?: string }) =>
      api.put(`/habits/${habitId}/logs`, {
        log_date: today(),
        status,
        skip_reason: reason ?? null,
      }),
    onSuccess: () => {
      toast.success("Habit updated")
      setSkipFor(null)
      setSkipReason("Not practical today")
      invalidate()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const createHabit = useMutation({
    mutationFn: async () => api.post("/habits", {
      title: title.trim(),
      schedule_type: scheduleType,
      dimension_id: dimensionId || null,
      period: scheduleType === "weekly" ? "week" : "day",
      days_of_week: scheduleType === "custom" ? days : null,
      start_date: today(),
    }),
    onSuccess: () => {
      toast.success("Habit created")
      setTitle("")
      setDimensionId("")
      setShowCreate(false)
      invalidate()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  function handleCreate(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    if (scheduleType === "custom" && days.length === 0) {
      toast.error("Choose at least one weekday")
      return
    }
    createHabit.mutate()
  }

  const allWeekly = habits.data?.data ?? []
  const weekly = selectedDimension === "all" ? allWeekly : allWeekly.filter((habit) => habit.dimension_id === selectedDimension)
  const visibleToday = (todayHabits.data ?? []).filter((habit) => selectedDimension === "all" || habit.dimension_id === selectedDimension)
  const weeklyTotals = useMemo(() => weekly.reduce((total, habit) => {
    const stats = habit.stats
    if (!stats) return total
    total.expected += stats.expected
    total.completed += stats.completed
    total.partial += stats.partial
    total.skipped += stats.skipped
    total.missed += stats.missed
    total.streaks += stats.current_streak
    total.longest = Math.max(total.longest, stats.longest_streak)
    return total
  }, { expected: 0, completed: 0, partial: 0, skipped: 0, missed: 0, streaks: 0, longest: 0 }), [weekly])
  const denominator = Math.max(weeklyTotals.expected - weeklyTotals.skipped, 0)
  const consistency = denominator ? Math.round(((weeklyTotals.completed + weeklyTotals.partial * 0.5) / denominator) * 100) : 0
  const dimensionTrends = useMemo(() => {
    const longHabits = longRange.data?.data ?? []
    const dimensionList = dimensions.data ?? []
    return dimensionList.map((dimension) => {
      const recent = allWeekly.filter((habit) => habit.dimension_id === dimension.id)
      const long = longHabits.filter((habit) => habit.dimension_id === dimension.id)
      const score = (items: HabitWithStats[]) => {
        const expected = items.reduce((sum, habit) => sum + (habit.stats?.expected ?? 0), 0)
        const skipped = items.reduce((sum, habit) => sum + (habit.stats?.skipped ?? 0), 0)
        const credit = items.reduce((sum, habit) => sum + (habit.stats?.completed ?? 0) + (habit.stats?.partial ?? 0) * 0.5, 0)
        return expected > skipped ? Math.round((credit / (expected - skipped)) * 100) : 0
      }
      return { name: dimension.name, dimensionId: dimension.id, recent: score(recent), baseline: score(long), habits: long.length }
    }).filter((item) => item.habits > 0)
  }, [longRange.data, allWeekly, dimensions.data])
  const doneToday = visibleToday.filter((habit) => habit.today_status === "completed").length
  const todayCount = visibleToday.length
  const todayProgress = todayCount ? Math.round((doneToday / todayCount) * 100) : 0

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader title="Habits" description="Small actions, repeated consistently. A skipped day is information, not failure." />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-muted-foreground">Filter habits and metrics by life dimension</p><Select value={selectedDimension} onValueChange={setSelectedDimension}><SelectTrigger className="w-full sm:w-64"><SelectValue placeholder="All dimensions" /></SelectTrigger><SelectContent><SelectItem value="all">All dimensions</SelectItem>{dimensions.data?.map((dimension) => <SelectItem key={dimension.id} value={dimension.id}>{dimension.name}</SelectItem>)}</SelectContent></Select></div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <StatCard label="Done today" value={`${doneToday}/${todayCount}`} hint="Scheduled for today" />
        <StatCard label="7-day consistency" value={formatPercent(consistency)} hint="Partial habits count half" />
        <StatCard label="Completed this week" value={String(weeklyTotals.completed)} hint={`${weeklyTotals.partial} partial`} />
        <StatCard label="Skipped this week" value={String(weeklyTotals.skipped)} hint="Excluded from consistency" />
      </div>

      <SectionCard title="Today's habits" description="Tap an action once to record it. You can change the status later today.">
        {todayHabits.isLoading ? <Loading rows={3} /> : null}
        {todayHabits.error ? <ErrorState message={errorMessage(todayHabits.error)} /> : null}
        {!todayHabits.isLoading && !todayHabits.error && todayCount === 0 ? (
          <EmptyState title="Nothing scheduled today" description="Enjoy the space, or add a habit with a schedule that fits your week." />
        ) : null}
        {todayCount > 0 ? (
          <div className="mb-3 space-y-2 rounded-xl bg-muted/50 p-3">
            <div className="flex items-center justify-between text-sm"><span className="font-medium">Today's completion</span><span className="font-semibold tabular-nums">{doneToday} of {todayCount} · {todayProgress}%</span></div>
            <Progress value={todayProgress} />
          </div>
        ) : null}
        <div className="space-y-3">
          {visibleToday.map((habit) => {
            const status = habit.today_status
            const isSkipping = skipFor === habit.id
            return (
              <div key={habit.id} className="rounded-xl border p-3 sm:p-4">
                <div className="flex min-w-0 items-start gap-3">
                  <div className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full ${status === "completed" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                    {status === "completed" ? <Check className="size-5" /> : <Circle className="size-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-5">{habit.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {habit.stats ? `${habit.stats.current_streak} day streak · ${formatPercent(habit.stats.adherence_percent)} this week` : "Build consistency one day at a time"}
                    </p>
                    {status ? <p className="mt-1 text-xs font-medium text-primary">Today: {statusLabel[status] ?? status}</p> : null}
                  </div>
                  <div className="hidden shrink-0 gap-1 sm:flex">
                    <Button size="sm" onClick={() => log.mutate({ habitId: habit.id, status: "completed" })} disabled={log.isPending}><Check className="mr-1 size-4" />Done</Button>
                    <Button size="sm" variant="outline" onClick={() => log.mutate({ habitId: habit.id, status: "partial" })} disabled={log.isPending}>Partial</Button>
                    <Button size="sm" variant="ghost" onClick={() => { setSkipFor(isSkipping ? null : habit.id); setSkipReason("Not practical today") }}>Skip</Button>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 sm:hidden">
                  <Button className="h-11" onClick={() => log.mutate({ habitId: habit.id, status: "completed" })} disabled={log.isPending}><Check className="mr-1 size-4" />Done</Button>
                  <Button className="h-11" variant="outline" onClick={() => log.mutate({ habitId: habit.id, status: "partial" })} disabled={log.isPending}>Partial</Button>
                  <Button className="h-11" variant="ghost" onClick={() => { setSkipFor(isSkipping ? null : habit.id); setSkipReason("Not practical today") }}><SkipForward className="mr-1 size-4" />Skip</Button>
                </div>
                {isSkipping ? (
                  <div className="mt-3 space-y-2 rounded-lg bg-muted/50 p-3">
                    <Label htmlFor={`skip-${habit.id}`}>Reason (you can keep it brief)</Label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input id={`skip-${habit.id}`} value={skipReason} onChange={(event) => setSkipReason(event.target.value)} placeholder="e.g. Unwell, travelling, rest day" />
                      <div className="flex gap-2"><Button className="flex-1 sm:flex-none" size="sm" disabled={!skipReason.trim() || log.isPending} onClick={() => log.mutate({ habitId: habit.id, status: "skipped", reason: skipReason.trim() })}>Confirm skip</Button><Button size="sm" variant="outline" onClick={() => setSkipFor(null)}>Cancel</Button></div>
                    </div>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </SectionCard>

      <SectionCard title="Life dimension trends" description="Compare each dimension’s recent 7-day consistency with its 90-day baseline. Partial completions count as half; skipped days are excluded.">
        {longRange.isLoading || habits.isLoading ? <Loading rows={3} /> : dimensionTrends.length ? <div className="h-72 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={dimensionTrends} margin={{ top: 8, right: 8, left: -18, bottom: 34 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" angle={-25} textAnchor="end" interval={0} height={58} tick={{ fontSize: 11 }} /><YAxis domain={[0, 100]} tickFormatter={(value) => `${value}%`} tick={{ fontSize: 11 }} /><Tooltip formatter={(value) => [`${value}%`, "Consistency"]} /><Bar dataKey="baseline" name="90-day baseline" fill="hsl(var(--muted-foreground))" radius={[4, 4, 0, 0]} /><Bar dataKey="recent" name="Last 7 days" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div> : <EmptyState title="No dimension data yet" description="Assign habits to life dimensions to see comparisons here." />}
      </SectionCard>

      <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(240px,.8fr)]">
        <SectionCard title="Your consistency" description={selectedDimension === "all" ? "A rolling 7-day view across active habits." : `Habits in ${dimensions.data?.find((item) => item.id === selectedDimension)?.name ?? "this dimension"}.`}>
          {habits.isLoading ? <Loading rows={3} /> : habits.error ? <ErrorState message={errorMessage(habits.error)} /> : weekly.length === 0 ? <EmptyState title="No habits yet" description="Create one small action to start building your routine." /> : (
            <div className="space-y-4">
              {weekly.map((habit) => (
                <div key={habit.id} className="space-y-2">
                  <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{habit.title}</p><p className="text-xs text-muted-foreground">{habit.stats?.completed ?? 0} done · {habit.stats?.partial ?? 0} partial · {habit.stats?.skipped ?? 0} skipped</p></div><span className="shrink-0 text-sm font-semibold tabular-nums">{formatPercent(habit.stats?.adherence_percent ?? 0)}</span></div>
                  <Progress value={habit.stats?.adherence_percent ?? 0} />
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><Flame className="size-3" />Current {habit.stats?.current_streak ?? 0} day streak</span><span>Best {habit.stats?.longest_streak ?? 0} days</span></div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
        <SectionCard title="Weekly snapshot" description="A realistic view of how the week is going.">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Expected</p><p className="mt-1 text-2xl font-semibold tabular-nums">{weeklyTotals.expected}</p></div>
            <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Missed</p><p className="mt-1 text-2xl font-semibold tabular-nums">{weeklyTotals.missed}</p></div>
            <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Longest streak</p><p className="mt-1 text-2xl font-semibold tabular-nums">{weeklyTotals.longest}</p></div>
            <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Partial credit</p><p className="mt-1 text-2xl font-semibold tabular-nums">{weeklyTotals.partial}</p></div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Skipped days are neutral and excluded from the consistency calculation. Partial completions count as half credit.</p>
        </SectionCard>
      </div>

      <SectionCard title="Manage habits" description="Create a routine that fits your actual life, not an ideal week.">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">{weekly.length} active {weekly.length === 1 ? "habit" : "habits"}</p>
          <Button size="sm" onClick={() => setShowCreate((value) => !value)}><Plus className="mr-2 size-4" />{showCreate ? "Close" : "Add habit"}</Button>
        </div>
        {showCreate ? (
          <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={handleCreate}>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="habit-title">Habit name</Label><Input id="habit-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Take a 15-minute walk" required /></div>
            <div className="space-y-1.5"><Label>Schedule</Label><Select value={scheduleType} onValueChange={setScheduleType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="daily">Daily</SelectItem><SelectItem value="weekly">Weekly</SelectItem><SelectItem value="custom">Selected days</SelectItem></SelectContent></Select></div>
            <div className="space-y-1.5"><Label>Life dimension</Label><Select value={dimensionId || "none"} onValueChange={(value) => setDimensionId(value === "none" ? "" : value)}><SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger><SelectContent><SelectItem value="none">No dimension</SelectItem>{dimensions.data?.map((dimension) => <SelectItem key={dimension.id} value={dimension.id}>{dimension.name}</SelectItem>)}</SelectContent></Select></div>
            {scheduleType === "custom" ? <div className="space-y-2 sm:col-span-2"><Label>Repeat on</Label><div className="grid grid-cols-4 gap-2 sm:grid-cols-7">{WEEKDAYS.map((day, index) => <Button key={day} type="button" size="sm" className="h-10" variant={days.includes(index) ? "default" : "outline"} onClick={() => setDays((current) => current.includes(index) ? current.filter((value) => value !== index) : [...current, index])}>{day}</Button>)}</div></div> : null}
            <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button><Button type="submit" disabled={createHabit.isPending || !title.trim()}>Create habit</Button></div>
          </form>
        ) : null}
      </SectionCard>
    </div>
  )
}
