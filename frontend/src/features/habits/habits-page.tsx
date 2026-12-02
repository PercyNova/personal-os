import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import {
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import api, { errorMessage } from "@/lib/api"
import { formatPercent, today } from "@/lib/format"
import type { HabitWithStats, LifeDimension, Page } from "@/types/api"

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

export function HabitsPage() {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState("")
  const [scheduleType, setScheduleType] = useState("daily")
  const [dimensionId, setDimensionId] = useState("")
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4])
  const [skipFor, setSkipFor] = useState<string | null>(null)
  const [skipReason, setSkipReason] = useState("")

  const todayHabits = useQuery({
    queryKey: ["habits", "today"],
    queryFn: async () => (await api.get<HabitWithStats[]>("/habits/today")).data,
  })
  const habits = useQuery({
    queryKey: ["habits"],
    queryFn: async () =>
      (await api.get<Page<HabitWithStats>>("/habits?window_days=28")).data,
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
    mutationFn: async ({
      habitId,
      status,
      reason,
    }: {
      habitId: string
      status: string
      reason?: string
    }) =>
      api.put(`/habits/${habitId}/logs`, {
        log_date: today(),
        status,
        skip_reason: reason ?? null,
      }),
    onSuccess: () => {
      toast.success("Logged")
      setSkipFor(null)
      setSkipReason("")
      invalidate()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const createHabit = useMutation({
    mutationFn: async () =>
      api.post("/habits", {
        title,
        schedule_type: scheduleType,
        dimension_id: dimensionId || null,
        period: scheduleType === "weekly" ? "week" : "day",
        days_of_week: scheduleType === "custom" ? days : null,
        start_date: today(),
      }),
    onSuccess: () => {
      toast.success("Habit created")
      setTitle("")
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

  return (
    <>
      <PageHeader
        title="Habits and routines"
        description="Consistency over a meaningful period, not an unbroken streak. A legitimate skip is neutral, not a failure."
      />

      <SectionCard
        title="Today"
        description="Only habits scheduled for today appear here."
      >
        {todayHabits.isLoading ? <Loading rows={2} /> : null}
        {todayHabits.error ? (
          <ErrorState message={errorMessage(todayHabits.error)} />
        ) : null}
        {todayHabits.data?.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Nothing is scheduled for today.
          </p>
        ) : (
          <ul className="divide-y">
            {todayHabits.data?.map((habit) => (
              <li key={habit.id} className="space-y-2 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">{habit.title}</p>
                    <p className="text-muted-foreground text-xs">
                      {habit.stats
                        ? `${habit.stats.completed}/${habit.stats.expected} in 28 days · ${formatPercent(
                            habit.stats.adherence_percent,
                          )} consistency · streak ${habit.stats.current_streak}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {habit.today_status ? (
                      <StatusBadge status={habit.today_status} />
                    ) : null}
                    <Button
                      size="sm"
                      onClick={() =>
                        log.mutate({ habitId: habit.id, status: "completed" })
                      }
                    >
                      Done
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        log.mutate({ habitId: habit.id, status: "partial" })
                      }
                    >
                      Partial
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setSkipFor(skipFor === habit.id ? null : habit.id)
                      }
                    >
                      Skip
                    </Button>
                  </div>
                </div>
                {skipFor === habit.id ? (
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-48 flex-1 space-y-1">
                      <Label htmlFor={`skip-${habit.id}`}>Why is it skipped?</Label>
                      <Input
                        id={`skip-${habit.id}`}
                        value={skipReason}
                        onChange={(event) => setSkipReason(event.target.value)}
                        placeholder="Travelling; schedule not realistic today"
                      />
                    </div>
                    <Button
                      size="sm"
                      disabled={!skipReason.trim()}
                      onClick={() =>
                        log.mutate({
                          habitId: habit.id,
                          status: "skipped",
                          reason: skipReason,
                        })
                      }
                    >
                      Record skip
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <SectionCard
        title="Create a habit"
        description="Start with a schedule you can actually keep."
      >
        <form className="grid gap-3 md:grid-cols-3" onSubmit={handleCreate}>
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="habit-title">Title</Label>
            <Input
              id="habit-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Morning walk"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Schedule</Label>
            <Select value={scheduleType} onValueChange={setScheduleType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="custom">Selected days</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Dimension</Label>
            <Select value={dimensionId} onValueChange={setDimensionId}>
              <SelectTrigger>
                <SelectValue placeholder="Optional" />
              </SelectTrigger>
              <SelectContent>
                {dimensions.data?.map((dimension) => (
                  <SelectItem key={dimension.id} value={dimension.id}>
                    {dimension.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {scheduleType === "custom" ? (
            <div className="space-y-1.5 md:col-span-2">
              <Label>Days</Label>
              <div className="flex flex-wrap gap-1">
                {WEEKDAYS.map((day, index) => (
                  <Button
                    key={day}
                    type="button"
                    size="sm"
                    variant={days.includes(index) ? "default" : "outline"}
                    onClick={() =>
                      setDays(
                        days.includes(index)
                          ? days.filter((value) => value !== index)
                          : [...days, index],
                      )
                    }
                  >
                    {day}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          <div className="md:col-span-3">
            <Button type="submit" disabled={createHabit.isPending}>
              Create habit
            </Button>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title="All habits"
        description="Rolling 28-day consistency."
      >
        {habits.isLoading ? <Loading rows={3} /> : null}
        {habits.data?.data.length === 0 ? (
          <EmptyState
            title="No habits yet"
            description="A habit is the smallest unit of evidence that your behaviour matches your intentions."
          />
        ) : (
          <ul className="space-y-4">
            {habits.data?.data.map((habit) => (
              <li key={habit.id} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{habit.title}</span>
                  <span className="text-muted-foreground text-xs">
                    {habit.schedule_type} ·{" "}
                    {habit.stats
                      ? `${habit.stats.completed}/${habit.stats.expected} · streak ${habit.stats.current_streak} · longest ${habit.stats.longest_streak}`
                      : "No data"}
                  </span>
                </div>
                <Progress value={habit.stats?.adherence_percent ?? 0} />
                <p className="text-muted-foreground text-xs">
                  {habit.stats
                    ? `${formatPercent(habit.stats.adherence_percent)} consistency · ${habit.stats.skipped} skipped (excluded)`
                    : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </>
  )
}
