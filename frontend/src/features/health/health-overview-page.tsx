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
import type { HealthOverview } from "@/types/api"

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

  const saveProfile = useMutation({
    mutationFn: async () => api.patch("/health/profile", {
      height_cm: height.trim() ? Number(height) : data?.profile.height_cm ?? null,
      goal_weight_kg: goal.trim() ? Number(goal) : data?.profile.goal_weight_kg ?? null,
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

  const data = overview.data
  const bmi = data?.profile.height_cm && data.latest_weight
    ? data.latest_weight.value / ((data.profile.height_cm / 100) ** 2)
    : null
  const selectedMetric = METRICS.find((item) => item.value === metricType) ?? METRICS[0]
  const chartPoints = useMemo(() => {
    const values = data?.weight_history.map((item) => item.value) ?? []
    if (values.length < 2) return ""
    const min = Math.min(...values) - 1
    const max = Math.max(...values) + 1
    return values.map((value, index) => {
      const x = 12 + (index / (values.length - 1)) * 296
      const y = 86 - ((value - min) / Math.max(max - min, 1)) * 70
      return `${x},${y}`
    }).join(" ")
  }, [data?.weight_history])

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
        description="A joined-up view of your physical wellbeing: body measurements, sleep, health trends and recent training."
        actions={
          <>
            <Button asChild variant="outline"><Link to="/health/fitness"><Dumbbell className="mr-2 size-4" />Fitness</Link></Button>
            <Button asChild variant="outline"><Link to="/health/food"><Apple className="mr-2 size-4" />Food</Link></Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <StatCard label="Current weight" value={data?.latest_weight ? `${data.latest_weight.value.toFixed(1)} kg` : "—"} hint={data?.latest_weight ? `Recorded ${new Date(data.latest_weight.recorded_at).toLocaleDateString()}` : "Record your first measurement"} />
        <StatCard label="Goal weight" value={data?.profile.goal_weight_kg ? `${data.profile.goal_weight_kg} kg` : "Not set"} hint="You can change this at any time" />
        <StatCard label="BMI" value={bmi === null ? "—" : bmi.toFixed(1)} hint={bmi === null ? "Add your height and a weight measurement" : "Screening measure; not a body-composition estimate"} />
        <StatCard label="Sleep average" value={data?.average_sleep_7d === null || data?.average_sleep_7d === undefined ? "—" : `${data.average_sleep_7d} hrs`} hint="Average from recorded entries over 7 days" />
      </div>

      <div className="grid min-w-0 gap-3 sm:gap-4 xl:grid-cols-[1.4fr_1fr]">
        <SectionCard title="Weight trend" description="Your recorded measurements over time.">
          {data?.weight_history.length ? (
            <>
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-semibold tabular-nums">{data.latest_weight?.value.toFixed(1)} kg</p>
                <p className="text-muted-foreground text-xs">{data.weight_history.length} measurement(s)</p>
              </div>
              {data.weight_history.length > 1 ? (
                <svg viewBox="0 0 320 100" role="img" aria-label="Weight trend chart" className="h-32 w-full overflow-visible">
                  <line x1="12" y1="88" x2="308" y2="88" className="stroke-border" strokeWidth="1" />
                  <polyline points={chartPoints} fill="none" className="stroke-primary" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : <p className="text-muted-foreground rounded-lg bg-muted/40 p-5 text-sm">Add another measurement to see your trend.</p>}
              <div className="text-muted-foreground mt-2 flex justify-between text-xs">
                <span>{new Date(data.weight_history[0].recorded_at).toLocaleDateString()}</span>
                <span>{new Date(data.weight_history[data.weight_history.length - 1].recorded_at).toLocaleDateString()}</span>
              </div>
            </>
          ) : <EmptyState title="No weight history yet" description="Add your first weight measurement to start building your progress chart." />}
        </SectionCard>

        <SectionCard title="Your health settings" description="Height is used to calculate BMI. Your target weight can be changed whenever your goal changes.">
          <form onSubmit={submitProfile} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="health-height">Height (cm)</Label>
              <Input id="health-height" type="number" min="1" max="300" step="0.1" value={height} onChange={(event) => setHeight(event.target.value)} placeholder={data?.profile.height_cm ? String(data.profile.height_cm) : "Enter height"} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="health-goal">Goal weight (kg)</Label>
              <Input id="health-goal" type="number" min="1" max="500" step="0.1" value={goal} onChange={(event) => setGoal(event.target.value)} placeholder={data?.profile.goal_weight_kg ? String(data.profile.goal_weight_kg) : "Set a target"} />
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
              <div className="flex items-center gap-3"><Moon className="text-muted-foreground size-5" /><div><p className="text-sm font-medium">Latest sleep</p><p className="text-muted-foreground text-xs">Estimated hours</p></div></div>
              <p className="font-semibold tabular-nums">{data?.latest_sleep ? `${data.latest_sleep.value} hrs` : "—"}</p>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5 sm:py-3">
              <div className="flex items-center gap-3"><HeartPulse className="text-muted-foreground size-5" /><div><p className="text-sm font-medium">Resting heart rate</p><p className="text-muted-foreground text-xs">7-day average</p></div></div>
              <p className="font-semibold tabular-nums">{data?.average_resting_heart_rate_7d ? `${data.average_resting_heart_rate_7d} bpm` : "—"}</p>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5 sm:py-3">
              <div className="flex items-center gap-3"><Scale className="text-muted-foreground size-5" /><div><p className="text-sm font-medium">Latest weight</p><p className="text-muted-foreground text-xs">Most recent entry</p></div></div>
              <p className="font-semibold tabular-nums">{data?.latest_weight ? `${data.latest_weight.value} kg` : "—"}</p>
            </div>
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Last workout" description="Your latest training session, pulled directly from Fitness.">
        {data?.last_workout ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
            <div className="flex items-center gap-3"><div className="grid size-10 place-items-center rounded-xl bg-muted"><Activity className="size-5" /></div><div><p className="font-medium">{data.last_workout.title}</p><p className="text-muted-foreground text-xs">{new Date(data.last_workout.performed_at).toLocaleString()}{data.last_workout.duration_minutes ? ` · ${data.last_workout.duration_minutes} min` : ""}</p></div></div>
            <Button asChild variant="outline"><Link to="/health/fitness">Open Fitness</Link></Button>
          </div>
        ) : <EmptyState title="No workout logged yet" description="Your most recent workout will appear here after you record one in Fitness." action={<Button asChild><Link to="/health/fitness">Go to Fitness</Link></Button>} />}
      </SectionCard>
    </>
  )
}
