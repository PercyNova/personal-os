import { useMemo, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CheckCircle2, ChevronDown, ChevronRight, Clock3, Flag, Plus, Target, TrendingUp } from "lucide-react"
import { toast } from "sonner"

import { EmptyState, ErrorState, Loading, PageHeader, SectionCard, StatusBadge, StatCard } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import api, { errorMessage } from "@/lib/api"
import { formatDate } from "@/lib/format"
import type { Goal, GoalDetail, LifeDimension, Page } from "@/types/api"

const GOAL_TYPES = ["quantitative", "qualitative", "behavioural", "capability", "identity"]
const STATUSES = ["active", "planned", "paused", "completed", "cancelled"]
const PRIORITIES = [
  { value: "1", label: "Critical" },
  { value: "2", label: "High" },
  { value: "3", label: "Medium" },
  { value: "4", label: "Low" },
  { value: "5", label: "Someday" },
]
const priorityLabel = (value: number) => PRIORITIES.find((item) => Number(item.value) === value)?.label ?? "Medium"
const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)))
const hasReachedNumericTarget = (goal: Pick<Goal, "baseline_value" | "target_value" | "current_value">): boolean => {
  if (goal.baseline_value == null || goal.target_value == null || goal.current_value == null) return false
  return goal.target_value >= goal.baseline_value
    ? goal.current_value >= goal.target_value
    : goal.current_value <= goal.target_value
}
const progressFor = (goal: GoalDetail): number => {
  if (goal.baseline_value != null && goal.target_value != null && goal.current_value != null) {
    const range = Math.abs(goal.target_value - goal.baseline_value)
    if (range === 0) return goal.current_value === goal.target_value ? 100 : 0
    const progress = goal.target_value >= goal.baseline_value
      ? (goal.current_value - goal.baseline_value) / range
      : (goal.baseline_value - goal.current_value) / range
    return clamp(progress * 100)
  }
  if (goal.milestones.length) {
    return clamp((goal.milestones.filter((item) => item.status === "completed").length / goal.milestones.length) * 100)
  }
  return goal.status === "completed" ? 100 : 0
}
const isOverdue = (goal: Goal) => Boolean(goal.target_date && new Date(goal.target_date + "T23:59:59") < new Date() && !["completed", "cancelled"].includes(goal.status))
const daysUntil = (date: string) => Math.ceil((new Date(date + "T00:00:00").getTime() - new Date(new Date().toDateString()).getTime()) / 86400000)

export function GoalsPage() {
  const queryClient = useQueryClient()
  const [expanded, setExpanded] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [filter, setFilter] = useState("active")
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [goalType, setGoalType] = useState("quantitative")
  const [dimensionId, setDimensionId] = useState("")
  const [priority, setPriority] = useState("2")
  const [startDate, setStartDate] = useState("")
  const [targetDate, setTargetDate] = useState("")
  const [measurement, setMeasurement] = useState("")
  const [baseline, setBaseline] = useState("")
  const [target, setTarget] = useState("")
  const [currentValues, setCurrentValues] = useState<Record<string, string>>({})
  const [milestoneTitle, setMilestoneTitle] = useState("")
  const [evidence, setEvidence] = useState("")

  const goals = useQuery({
    queryKey: ["goals"],
    queryFn: async () => (await api.get<Page<Goal>>("/goals")).data,
  })
  const dimensions = useQuery({
    queryKey: ["dimensions"],
    queryFn: async () => (await api.get<LifeDimension[]>("/dimensions")).data,
  })
  const details = useQuery({
    queryKey: ["goal-details", goals.data?.data.map((goal) => goal.id).join(",")],
    enabled: Boolean(goals.data?.data.length),
    queryFn: async () => {
      const rows = await Promise.all(goals.data!.data.map(async (goal) =>
        (await api.get<GoalDetail>(`/goals/${goal.id}`)).data
      ))
      return Object.fromEntries(rows.map((goal) => [goal.id, goal])) as Record<string, GoalDetail>
    },
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["goals"] })
    queryClient.invalidateQueries({ queryKey: ["goal-details"] })
    queryClient.invalidateQueries({ queryKey: ["goal"] })
    queryClient.invalidateQueries({ queryKey: ["dashboard"] })
  }

  const createGoal = useMutation({
    mutationFn: async () => (await api.post<GoalDetail>("/goals", {
      title: title.trim(),
      description: description.trim() || null,
      goal_type: goalType,
      dimension_id: dimensionId || null,
      priority: Number(priority),
      start_date: startDate || null,
      target_date: targetDate || null,
      measurement_method: measurement.trim() || null,
      baseline_value: baseline === "" ? null : Number(baseline),
      target_value: target === "" ? null : Number(target),
      status: "active",
    })).data,
    onSuccess: () => {
      toast.success("Goal created")
      setTitle(""); setDescription(""); setMeasurement(""); setStartDate(""); setTargetDate("")
      setBaseline(""); setTarget(""); setDimensionId(""); setShowCreate(false)
      invalidate()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
  const updateGoal = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: Record<string, unknown> }) => {
      const goal = goals.data?.data.find((item) => item.id === id)
      if (values.status === "completed" && goal && goal.baseline_value != null && goal.target_value != null && !hasReachedNumericTarget({ ...goal, current_value: goal.current_value })) {
        throw new Error("This goal has not reached its numeric target yet.")
      }
      return api.patch(`/goals/${id}`, values)
    },
    onSuccess: () => { toast.success("Goal updated"); invalidate() },
    onError: (error) => toast.error(errorMessage(error)),
  })
  const addMilestone = useMutation({
    mutationFn: async (goalId: string) => api.post(`/goals/${goalId}/milestones`, { title: milestoneTitle.trim() }),
    onSuccess: () => { toast.success("Milestone added"); setMilestoneTitle(""); invalidate() },
    onError: (error) => toast.error(errorMessage(error)),
  })
  const completeMilestone = useMutation({
    mutationFn: async (id: string) => api.patch(`/milestones/${id}`, { status: "completed" }),
    onSuccess: invalidate,
    onError: (error) => toast.error(errorMessage(error)),
  })
  const completeGoal = useMutation({
    mutationFn: async (id: string) => {
      const goal = goals.data?.data.find((item) => item.id === id)
      if (goal && goal.baseline_value != null && goal.target_value != null && !hasReachedNumericTarget(goal)) {
        throw new Error("Reach the numeric target before completing this goal.")
      }
      return api.post(`/goals/${id}/complete`, { evidence })
    },
    onSuccess: () => { toast.success("Goal completed"); setEvidence(""); invalidate() },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const allGoals = goals.data?.data ?? []
  const activeGoals = allGoals.filter((goal) => ["active", "planned"].includes(goal.status))
  const visibleGoals = useMemo(() => filter === "all" ? allGoals : allGoals.filter((goal) => filter === "active" ? ["active", "planned"].includes(goal.status) : goal.status === filter), [allGoals, filter])
  const progressValues = activeGoals.map((goal) => progressFor(details.data?.[goal.id] ?? { ...goal, milestones: [] }))
  const averageProgress = progressValues.length ? Math.round(progressValues.reduce((sum, value) => sum + value, 0) / progressValues.length) : 0
  const completedCount = allGoals.filter((goal) => goal.status === "completed").length
  const overdueCount = activeGoals.filter(isOverdue).length
  const dueSoonCount = activeGoals.filter((goal) => goal.target_date && !isOverdue(goal) && daysUntil(goal.target_date) <= 30).length

  const byDimension = dimensions.data?.map((dimension) => {
    const items = activeGoals.filter((goal) => goal.dimension_id === dimension.id)
    const values = items.map((goal) => progressFor(details.data?.[goal.id] ?? { ...goal, milestones: [] }))
    return { name: dimension.name, count: items.length, progress: values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0 }
  }).filter((item) => item.count) ?? []

  function handleCreate(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    if (startDate && targetDate && startDate > targetDate) { toast.error("Target date must be after the start date."); return }
    if ((baseline !== "" || target !== "") && (baseline === "" || target === "")) { toast.error("Enter both a baseline and a target, or leave both blank."); return }
    createGoal.mutate()
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader title="Goals" description="A clear view of what matters, how far you have come, and what needs attention." />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-sm">Keep your active priorities visible. Deadlines are optional.</p>
        <Button onClick={() => setShowCreate((value) => !value)} size="sm"><Plus className="mr-2 size-4" />{showCreate ? "Close form" : "New goal"}</Button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5 sm:gap-3">
        <StatCard label="Active goals" value={String(activeGoals.length)} hint="In progress or planned" />
        <StatCard label="Average progress" value={`${averageProgress}%`} hint="Across active goals" />
        <StatCard label="Completed" value={String(completedCount)} hint="All-time achievements" />
        <StatCard label="Due soon" value={String(dueSoonCount)} hint="Within 30 days" />
        <StatCard label="Overdue" value={String(overdueCount)} hint="Needs a decision" />
      </div>

      {showCreate ? (
        <SectionCard title="Create a goal" description="Define the outcome, choose its importance, and decide how progress will be measured.">
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="goal-title">Goal title</Label><Input id="goal-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Build a consistent training routine" required /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="goal-description">Description</Label><Textarea id="goal-description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Why does this matter? What does success look like?" rows={2} /></div>
            <div className="space-y-1.5"><Label>Priority</Label><Select value={priority} onValueChange={setPriority}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PRIORITIES.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1.5"><Label>Life dimension</Label><Select value={dimensionId || "none"} onValueChange={(value) => setDimensionId(value === "none" ? "" : value)}><SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger><SelectContent><SelectItem value="none">No dimension</SelectItem>{dimensions.data?.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1.5"><Label>Goal type</Label><Select value={goalType} onValueChange={setGoalType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{GOAL_TYPES.map((item) => <SelectItem key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1.5"><Label htmlFor="goal-measurement">How will you measure it?</Label><Input id="goal-measurement" value={measurement} onChange={(event) => setMeasurement(event.target.value)} placeholder="e.g. Weight in kg, completed milestones" /></div>
            <div className="space-y-1.5"><Label htmlFor="goal-start">Start date (optional)</Label><Input id="goal-start" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="goal-target-date">Target date (optional)</Label><Input id="goal-target-date" type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="goal-baseline">Starting value (optional)</Label><Input id="goal-baseline" type="number" step="any" value={baseline} onChange={(event) => setBaseline(event.target.value)} placeholder="e.g. 112" /></div>
            <div className="space-y-1.5"><Label htmlFor="goal-target-value">Target value (optional)</Label><Input id="goal-target-value" type="number" step="any" value={target} onChange={(event) => setTarget(event.target.value)} placeholder="e.g. 90" /></div>
            <p className="text-muted-foreground text-xs sm:col-span-2">For numeric goals, enter both a starting value and target. The current value can be updated from the goal card. For other goals, milestones determine progress. You can also use a 0–100 target for manual percentage tracking.</p>
            <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button><Button type="submit" disabled={createGoal.isPending}>Create goal</Button></div>
          </form>
        </SectionCard>
      ) : null}

      <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,1.6fr)_minmax(260px,.8fr)]">
        <SectionCard title="Goal progress" description="Progress is calculated from numeric targets or completed milestones.">
          {goals.isLoading ? <Loading rows={4} /> : goals.error ? <ErrorState message={errorMessage(goals.error)} /> : visibleGoals.length === 0 ? <EmptyState title="No goals in this view" description="Create a goal or choose another filter." /> : (
            <div className="space-y-1">
              {visibleGoals.map((goal) => {
                const detail = details.data?.[goal.id]
                const progress = detail ? progressFor(detail) : goal.status === "completed" ? 100 : 0
                const completedBeforeTarget = goal.status === "completed"
                  && goal.baseline_value != null
                  && goal.target_value != null
                  && !hasReachedNumericTarget(goal)
                const displayedStatus = completedBeforeTarget ? "active" : goal.status
                const open = expanded === goal.id
                const overdue = isOverdue(goal)
                return (
                  <div key={goal.id} className="rounded-xl border p-3 sm:p-4">
                    <button type="button" className="flex w-full min-w-0 items-start gap-3 text-left" onClick={() => setExpanded(open ? null : goal.id)}>
                      <div className="mt-0.5 rounded-lg bg-muted p-2"><Target className="size-4" /></div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2"><p className="truncate text-sm font-semibold">{goal.title}</p><StatusBadge status={displayedStatus} /></div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"><span>{priorityLabel(goal.priority)} priority</span><span>{goal.target_date ? `Due ${formatDate(goal.target_date)}` : "No deadline"}</span>{overdue ? <span className="text-destructive">Overdue</span> : null}</div>
                        <div className="flex items-center gap-2"><div className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} /></div><span className="w-10 text-right text-xs font-semibold tabular-nums">{progress}%</span></div>
                      </div>
                      {open ? <ChevronDown className="mt-1 size-4 shrink-0" /> : <ChevronRight className="mt-1 size-4 shrink-0" />}
                    </button>
                    {open ? (
                      <div className="mt-4 space-y-4 border-t pt-4">
                        {details.isLoading ? <Loading rows={2} /> : null}
                        {detail ? <>
                          {goal.description ? <p className="text-sm text-muted-foreground">{goal.description}</p> : null}
                          <div className="flex flex-wrap gap-2">
                            {STATUSES.map((status) => <Button key={status} size="sm" variant={displayedStatus === status ? "default" : "outline"} onClick={() => updateGoal.mutate({ id: goal.id, values: { status } })}>{status[0].toUpperCase() + status.slice(1)}</Button>)}
                          </div>
                          {goal.baseline_value != null && goal.target_value != null ? (
                            <div className="grid gap-2 rounded-lg bg-muted/50 p-3 sm:grid-cols-3">
                              <div><p className="text-xs text-muted-foreground">Starting</p><p className="font-semibold tabular-nums">{goal.baseline_value}</p></div>
                              <div><p className="text-xs text-muted-foreground">Current</p><p className="font-semibold tabular-nums">{goal.current_value ?? goal.baseline_value}</p></div>
                              <div><p className="text-xs text-muted-foreground">Target</p><p className="font-semibold tabular-nums">{goal.target_value}</p></div>
                              <div className="space-y-1 sm:col-span-3"><Label htmlFor={`current-${goal.id}`}>Update current value</Label><div className="flex gap-2"><Input id={`current-${goal.id}`} type="number" step="any" value={currentValues[goal.id] ?? String(goal.current_value ?? goal.baseline_value)} onChange={(event) => setCurrentValues((values) => ({ ...values, [goal.id]: event.target.value }))} /><Button size="sm" disabled={currentValues[goal.id] === undefined || currentValues[goal.id] === "" || updateGoal.isPending} onClick={() => updateGoal.mutate({ id: goal.id, values: { current_value: Number(currentValues[goal.id]) } })}>Update</Button></div></div>
                            </div>
                          ) : null}
                          <Separator />
                          <div className="space-y-2">
                            <div className="flex items-center justify-between"><p className="text-sm font-semibold">Milestones</p><span className="text-xs text-muted-foreground">{detail.milestones.filter((item) => item.status === "completed").length}/{detail.milestones.length} complete</span></div>
                            {detail.milestones.length ? <div className="space-y-2">{detail.milestones.map((milestone) => <div key={milestone.id} className="flex items-center justify-between gap-2 text-sm"><span className={milestone.status === "completed" ? "text-muted-foreground line-through" : ""}>{milestone.title}</span>{milestone.status === "completed" ? <CheckCircle2 className="size-4 text-primary" /> : <Button size="sm" variant="outline" onClick={() => completeMilestone.mutate(milestone.id)}>Complete</Button>}</div>)}</div> : <p className="text-xs text-muted-foreground">No milestones yet. Add a few meaningful steps to make this goal easier to track.</p>}
                            <div className="flex gap-2"><Input value={milestoneTitle} onChange={(event) => setMilestoneTitle(event.target.value)} placeholder="Add a milestone" /><Button size="sm" variant="outline" disabled={!milestoneTitle.trim() || addMilestone.isPending} onClick={() => addMilestone.mutate(goal.id)}>Add</Button></div>
                          </div>
                          <Separator />
                          <div className="space-y-2"><Label htmlFor={`evidence-${goal.id}`}>Completion evidence</Label><Textarea id={`evidence-${goal.id}`} value={evidence} onChange={(event) => setEvidence(event.target.value)} placeholder="What proves this goal is complete?" rows={2} /><Button size="sm" disabled={!evidence.trim() || completeGoal.isPending || (goal.baseline_value != null && goal.target_value != null && !hasReachedNumericTarget(goal))} onClick={() => completeGoal.mutate(goal.id)}>Mark goal complete</Button>
                            {goal.baseline_value != null && goal.target_value != null && !hasReachedNumericTarget(goal) ? <p className="text-xs text-muted-foreground">This goal can only be completed once the target value is reached.</p> : null}</div>
                        </> : null}
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          )}
        </SectionCard>

        <div className="space-y-3">
          <SectionCard title="Focus by dimension" description="Average progress across active goals.">
            {byDimension.length ? <div className="space-y-4">{byDimension.map((item) => <div key={item.name} className="space-y-1.5"><div className="flex items-center justify-between gap-2 text-sm"><span className="truncate">{item.name}</span><span className="text-muted-foreground tabular-nums">{item.progress}%</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${item.progress}%` }} /></div><p className="text-xs text-muted-foreground">{item.count} active {item.count === 1 ? "goal" : "goals"}</p></div>)}</div> : <p className="text-sm text-muted-foreground">Assign goals to life dimensions to see progress here.</p>}
          </SectionCard>
          <SectionCard title="Attention needed">
            <div className="space-y-3">
              <div className="flex items-center gap-3"><div className="rounded-lg bg-muted p-2"><Clock3 className="size-4" /></div><div className="min-w-0 flex-1"><p className="text-sm font-medium">Upcoming deadlines</p><p className="text-xs text-muted-foreground">{dueSoonCount} goal{dueSoonCount === 1 ? "" : "s"} due within 30 days</p></div><span className="font-semibold tabular-nums">{dueSoonCount}</span></div>
              <div className="flex items-center gap-3"><div className="rounded-lg bg-muted p-2"><Flag className="size-4" /></div><div className="min-w-0 flex-1"><p className="text-sm font-medium">Overdue goals</p><p className="text-xs text-muted-foreground">Review, re-plan or pause them</p></div><span className="font-semibold tabular-nums">{overdueCount}</span></div>
              <div className="flex items-center gap-3"><div className="rounded-lg bg-muted p-2"><TrendingUp className="size-4" /></div><div className="min-w-0 flex-1"><p className="text-sm font-medium">Goals without deadlines</p><p className="text-xs text-muted-foreground">Progress can continue without a due date</p></div><span className="font-semibold tabular-nums">{activeGoals.filter((goal) => !goal.target_date).length}</span></div>
            </div>
          </SectionCard>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Progress is based on recorded values or milestone completion. No historical progress is fabricated.</p>
        <Select value={filter} onValueChange={setFilter}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Active & planned</SelectItem><SelectItem value="all">All goals</SelectItem><SelectItem value="paused">Paused</SelectItem><SelectItem value="completed">Completed</SelectItem><SelectItem value="cancelled">Cancelled</SelectItem></SelectContent></Select>
      </div>
    </div>
  )
}
