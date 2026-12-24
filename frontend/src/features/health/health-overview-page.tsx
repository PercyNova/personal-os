import { useMemo, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Activity, Apple, Dumbbell, HeartPulse, Moon, Scale } from "lucide-react"
import { Link } from "react-router-dom"
import { toast } from "sonner"

import { EmptyState, ErrorState, Loading, PageHeader, SectionCard, StatCard } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import api, { errorMessage } from "@/lib/api"
import type { HealthOverview, UserSettings } from "@/types/api"

const METRICS = [
  { value: "weight_kg", label: "Weight", unit: "kg" },
  { value: "sleep_hours", label: "Sleep", unit: "hours" },
  { value: "waist_cm", label: "Waist", unit: "cm" },
  { value: "resting_heart_rate_bpm", label: "Resting heart rate", unit: "bpm" },
  { value: "systolic_bp", label: "Systolic blood pressure", unit: "mmHg" },
  { value: "diastolic_bp", label: "Diastolic blood pressure", unit: "mmHg" },
  { value: "steps", label: "Steps", unit: "steps" },
  { value: "water_ml", label: "Water intake", unit: "ml" },
]

export function HealthOverviewPage() {
  const queryClient = useQueryClient()
  const [height, setHeight] = useState("")
  const [goal, setGoal] = useState("")
  const [metricType, setMetricType] = useState("weight_kg")
  const [metricValue, setMetricValue] = useState("")
  const [metricDate, setMetricDate] = useState(new Date().toISOString().slice(0, 16))

  const overview = useQuery({
    queryKey: ["health-overview"],
    queryFn: async () => (await api.get<HealthOverview>("/health/overview")).data,
  })
  const settings = useQuery({
    queryKey: ["settings"],
    queryFn: async () => (await api.get<UserSettings>("/settings")).data,
  })

  const data = overview.data
  const weightHistory = data?.weight_history ?? []
  const firstWeight = weightHistory[0]
  const latestWeight = data?.latest_weight
  const goalWeight = data?.profile.goal_weight_kg ?? 90
  const currentWeight = latestWeight?.value ?? null
  const totalChange = firstWeight && currentWeight !== null ? currentWeight - firstWeight.value : null
  const elapsedWeeks = firstWeight && latestWeight
    ? (new Date(latestWeight.recorded_at).getTime() - new Date(firstWeight.recorded_at).getTime()) / (7 * 24 * 60 * 60 * 1000)
    : 0
  const weeklyChange = totalChange !== null && elapsedWeeks > 0 ? totalChange / elapsedWeeks : null
  const remaining = currentWeight !== null && goalWeight !== null ? Math.abs(currentWeight - goalWeight) : null
  const progress = firstWeight && currentWeight !== null && goalWeight !== null
    ? Math.max(0, Math.min(100, goalWeight === firstWeight.value
      ? (currentWeight === goalWeight ? 100 : 0)
      : ((currentWeight - firstWeight.value) / (goalWeight - firstWeight.value)) * 100))
    : null
  const bmi = data?.profile.height_cm && latestWeight
    ? latestWeight.value / ((data.profile.height_cm / 100) ** 2)
    : null
  const selectedMetric = METRICS.find((item) => item.value === metricType) ?? METRICS[0]
  const chartScale = useMemo(() => {
    const values = [...weightHistory.map((item) => item.value), ...(goalWeight === null ? [] : [goalWeight])]
    if (!values.length) return null
    const min = Math.min(...values) - 1
    const max = Math.max(...values) + 1
    const yFor = (value: number) => 96 - ((value - min) / Math.max(max - min, 1)) * 76
    const points = weightHistory.map((item, index) => {
      const x = 12 + (index / Math.max(weightHistory.length - 1, 1)) * 296
      return { x, y: yFor(item.value) }
    })
    return { points: points.map((point) => `${point.x},${point.y}`).join(" "), targetY: goalWeight === null ? null : yFor(goalWeight) }
  }, [weightHistory, goalWeight])

  const saveProfile = useMutation({
    mutationFn: async () => api.patch("/health/profile", {
      height_cm: height.trim() ? Number(height) : data?.profile.height_cm ?? null,
      goal_weight_kg: goal.trim() ? Number(goal) : data?.profile.goal_weight_kg ?? 90,
    }),
    onSuccess: () => {
      toast.success("Health goals updated")
      queryClient.invalidateQueries({ queryKey: ["health-overview"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const saveMetric = useMutation({
    mutationFn: async () => api.post("/health/metrics", {
      metric_type: metricType,
      value: Number(metricValue),
      recorded_at: new Date(metricDate).toISOString(),
    }),
    onSuccess: () => {
      toast.success("Health measurement saved")
      setMetricValue("")
      queryClient.invalidateQueries({ queryKey: ["health-overview"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  function submitProfile(event: FormEvent) {
    event.preventDefault()
    if ((height && Number(height) <= 0) || (goal && Number(goal) <= 0)) {
      toast.error("Height and goal weight must be positive numbers.")
      return
    }
    saveProfile.mutate()
  }

  function submitMetric(event: FormEvent) {
    event.preventDefault()
    if (!metricValue || Number(metricValue) < 0) {
      toast.error("Enter a valid measurement.")
      return
    }
    saveMetric.mutate()
  }

  if (overview.isLoading) return <Loading rows={5} />
  if (overview.error) return <ErrorState message={errorMessage(overview.error)} retry={() => overview.refetch()} />

  return (
    <>
      <PageHeader
        title="Health"
        description="Track your body measurements, weight goal, sleep and recent training."
        actions={
          <>
            <Button asChild variant="outline"><Link to="/health/fitness"><Dumbbell className="mr-2 size-4" />Fitness</Link></Button>
            {settings.data && !settings.data.hidden_pages.includes("food") ? <Button asChild variant="outline"><Link to="/health/food"><Apple className="mr-2 size-4" />Food</Link></Button> : null}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <StatCard label="Current weight" value={currentWeight === null ? "—" : `${currentWeight.toFixed(1)} kg`} hint={latestWeight ? `Recorded ${new Date(latestWeight.recorded_at).toLocaleDateString()}` : "Record your first measurement"} />
        <StatCard label="Target weight" value={goalWeight === null ? "Not set" : `${goalWeight.toFixed(1)} kg`} hint="Your goal weight" />
        <StatCard label="Still to go" value={remaining === null ? "—" : `${remaining.toFixed(1)} kg`} hint={remaining === null ? "Set a target and log your weight" : remaining === 0 ? "Target reached" : goalWeight !== null && currentWeight !== null && currentWeight > goalWeight ? "To lose" : "To gain"} />
        <StatCard label="Goal progress" value={progress === null ? "—" : `${progress.toFixed(0)}%`} progress={progress ?? undefined} hint={progress === null ? "Needs a starting weight and target" : "Measured from your first recorded weight"} />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <StatCard label="Change since start" value={totalChange === null ? "—" : `${totalChange > 0 ? "+" : ""}${totalChange.toFixed(1)} kg`} hint={firstWeight ? `Since ${new Date(firstWeight.recorded_at).toLocaleDateString()}` : "First measurement becomes your baseline"} />
        <StatCard label="Average weekly change" value={weeklyChange === null ? "—" : `${weeklyChange > 0 ? "+" : ""}${weeklyChange.toFixed(2)} kg`} hint="Based on first and latest recorded weights" />
        <StatCard label="BMI" value={bmi === null ? "—" : bmi.toFixed(1)} hint={bmi === null ? "Add your height and a weight measurement" : "Screening measure, not body composition"} />
        <StatCard label="Sleep average" value={data?.average_sleep_7d == null ? "—" : `${data.average_sleep_7d} hrs`} hint="Recorded entries over 7 days" />
      </div>

      <div className="grid min-w-0 gap-3 sm:gap-4 xl:grid-cols-[1.4fr_1fr]">
        <SectionCard title="Weight progress" description="Your recorded weight against your target. The first measurement is used as your starting baseline.">
          {weightHistory.length ? (
            <>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-2xl font-semibold tabular-nums">{currentWeight?.toFixed(1)} kg</p>
                <p className="text-xs text-muted-foreground">{weightHistory.length} measurement(s)</p>
              </div>
              {weightHistory.length > 1 && chartScale ? (
                <svg viewBox="0 0 320 112" role="img" aria-label="Weight progress chart with target line" className="h-36 w-full overflow-visible">
                  <line x1="12" y1="96" x2="308" y2="96" className="stroke-border" strokeWidth="1" />
                  {chartScale.targetY !== null ? <line x1="12" y1={chartScale.targetY} x2="308" y2={chartScale.targetY} className="stroke-[var(--success)]" strokeWidth="1.5" strokeDasharray="5 4" /> : null}
                  <polyline points={chartScale.points} fill="none" className="stroke-primary" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  {chartScale.points.split(" ").map((point, index) => {
                    const [cx, cy] = point.split(",")
                    return <circle key={index} cx={cx} cy={cy} r="4" className="fill-primary stroke-card stroke-2 hover:stroke-[6px] hover:stroke-primary/30"><title>{`${weightHistory[index]?.value} kg`}</title></circle>
                  })}
                </svg>
              ) : <p className="rounded-lg bg-muted/40 p-5 text-sm text-muted-foreground">Add another measurement to see your trend.</p>}
              <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                <span>{new Date(weightHistory[0].recorded_at).toLocaleDateString()}</span>
                <span>{goalWeight === null ? "No target line set" : `Target: ${goalWeight.toFixed(1)} kg`}</span>
                <span>{new Date(weightHistory[weightHistory.length - 1].recorded_at).toLocaleDateString()}</span>
              </div>
            </>
          ) : <EmptyState title="No weight history yet" description="Add your first weight measurement to start tracking your progress toward your target." />}
        </SectionCard>

        <SectionCard title="Your health settings" description="Set your height and target weight. Your first recorded weight becomes your progress baseline.">
          <form onSubmit={submitProfile} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="health-height">Height (cm)</Label>
              <Input id="health-height" type="number" min="1" max="300" step="0.1" value={height} onChange={(event) => setHeight(event.target.value)} placeholder={data?.profile.height_cm ? String(data.profile.height_cm) : "Enter height"} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="health-goal">Goal weight (kg)</Label>
              <Input id="health-goal" type="number" min="1" max="500" step="0.1" value={goal} onChange={(event) => setGoal(event.target.value)} placeholder={String(goalWeight)} />
            </div>
            <Button type="submit" disabled={saveProfile.isPending}>Save health settings</Button>
          </form>
        </SectionCard>
      </div>

      <div className="grid min-w-0 gap-3 sm:gap-4 lg:grid-cols-2">
        <SectionCard title="Log a health measurement" description="Record weight, estimated sleep, waist, heart rate, blood pressure, steps or water intake.">
          <form onSubmit={submitMetric} className="grid grid-cols-2 gap-2 sm:gap-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Measurement</Label>
              <Select value={metricType} onValueChange={setMetricType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{METRICS.map((item) => <SelectItem key={item.value} value={item.value}>{item.label} ({item.unit})</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="health-value">Value ({selectedMetric.unit})</Label>
              <Input id="health-value" type="number" min="0" step="any" value={metricValue} onChange={(event) => setMetricValue(event.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="health-date">Date and time</Label>
              <Input id="health-date" type="datetime-local" value={metricDate} onChange={(event) => setMetricDate(event.target.value)} required />
            </div>
            <div className="sm:col-span-2"><Button type="submit" disabled={saveMetric.isPending}>Save measurement</Button></div>
          </form>
        </SectionCard>

        <SectionCard title="Recent health signals" description="Averages are calculated only from measurements you have actually recorded.">
          <div className="divide-y">
            <div className="flex items-center justify-between gap-2 py-2.5 sm:py-3">
              <div className="flex items-center gap-3"><Moon className="size-5 text-muted-foreground" /><div><p className="text-sm font-medium">Latest sleep</p><p className="text-xs text-muted-foreground">Estimated hours</p></div></div>
              <p className="font-semibold tabular-nums">{data?.latest_sleep ? `${data.latest_sleep.value} hrs` : "—"}</p>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5 sm:py-3">
              <div className="flex items-center gap-3"><HeartPulse className="size-5 text-muted-foreground" /><div><p className="text-sm font-medium">Resting heart rate</p><p className="text-xs text-muted-foreground">7-day average</p></div></div>
              <p className="font-semibold tabular-nums">{data?.average_resting_heart_rate_7d ? `${data.average_resting_heart_rate_7d} bpm` : "—"}</p>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5 sm:py-3">
              <div className="flex items-center gap-3"><Scale className="size-5 text-muted-foreground" /><div><p className="text-sm font-medium">Latest weight</p><p className="text-xs text-muted-foreground">Most recent entry</p></div></div>
              <p className="font-semibold tabular-nums">{latestWeight ? `${latestWeight.value.toFixed(1)} kg` : "—"}</p>
            </div>
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Last workout" description="Your latest training session, pulled directly from Fitness.">
        {data?.last_workout ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
            <div className="flex items-center gap-3"><div className="grid size-10 place-items-center rounded-xl bg-muted"><Activity className="size-5" /></div><div><p className="font-medium">{data.last_workout.title}</p><p className="text-xs text-muted-foreground">{new Date(data.last_workout.performed_at).toLocaleString()}{data.last_workout.duration_minutes ? ` · ${data.last_workout.duration_minutes} min` : ""}</p></div></div>
            <Button asChild variant="outline"><Link to="/health/fitness">Open Fitness</Link></Button>
          </div>
        ) : <EmptyState title="No workout logged yet" description="Your most recent workout will appear here after you import one from Hevy." action={<Button asChild><Link to="/health/fitness">Go to Fitness</Link></Button>} />}
      </SectionCard>
    </>
  )
}
