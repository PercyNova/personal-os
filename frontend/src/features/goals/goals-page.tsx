import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ChevronDown, ChevronRight } from "lucide-react"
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
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import api, { errorMessage } from "@/lib/api"
import { formatDate } from "@/lib/format"
import type { Goal, GoalDetail, LifeDimension, Page } from "@/types/api"

const GOAL_TYPES = [
  "quantitative",
  "qualitative",
  "behavioural",
  "capability",
  "identity",
]

export function GoalsPage() {
  const queryClient = useQueryClient()
  const [expanded, setExpanded] = useState<string | null>(null)
  const [title, setTitle] = useState("")
  const [goalType, setGoalType] = useState("behavioural")
  const [dimensionId, setDimensionId] = useState("")
  const [priority, setPriority] = useState("3")
  const [targetDate, setTargetDate] = useState("")
  const [measurement, setMeasurement] = useState("")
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
  const detail = useQuery({
    queryKey: ["goal", expanded],
    enabled: Boolean(expanded),
    queryFn: async () => (await api.get<GoalDetail>(`/goals/${expanded}`)).data,
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["goals"] })
    queryClient.invalidateQueries({ queryKey: ["goal", expanded] })
    queryClient.invalidateQueries({ queryKey: ["dashboard"] })
  }

  const createGoal = useMutation({
    mutationFn: async () =>
      (
        await api.post<GoalDetail>("/goals", {
          title,
          goal_type: goalType,
          dimension_id: dimensionId || null,
          priority: Number(priority),
          target_date: targetDate || null,
          measurement_method: measurement || null,
          status: "active",
        })
      ).data,
    onSuccess: () => {
      toast.success("Goal created")
      setTitle("")
      setMeasurement("")
      setTargetDate("")
      invalidate()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) =>
      api.patch(`/goals/${id}`, { status }),
    onSuccess: invalidate,
    onError: (error) => toast.error(errorMessage(error)),
  })

  const completeGoal = useMutation({
    mutationFn: async (id: string) =>
      api.post(`/goals/${id}/complete`, { evidence }),
    onSuccess: () => {
      toast.success("Goal completed with evidence")
      setEvidence("")
      invalidate()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const addMilestone = useMutation({
    mutationFn: async (goalId: string) =>
      api.post(`/goals/${goalId}/milestones`, { title: milestoneTitle }),
    onSuccess: () => {
      toast.success("Milestone added")
      setMilestoneTitle("")
      invalidate()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const completeMilestone = useMutation({
    mutationFn: async (id: string) =>
      api.patch(`/milestones/${id}`, { status: "completed" }),
    onSuccess: invalidate,
    onError: (error) => toast.error(errorMessage(error)),
  })

  function handleCreate(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    createGoal.mutate()
  }

  return (
    <>
      <PageHeader
        title="Goals"
        description="Measurable outcomes with an explicit method. An overdue goal is a decision point, not an automatic failure."
      />

      <SectionCard title="Create a goal" description="Be specific about how success is measured.">
        <form className="grid gap-3 md:grid-cols-2" onSubmit={handleCreate}>
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="goal-title">Title</Label>
            <Input
              id="goal-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Train four times per week for eight weeks"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select value={goalType} onValueChange={setGoalType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GOAL_TYPES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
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
          <div className="space-y-1.5">
            <Label htmlFor="priority">Priority (1 highest)</Label>
            <Input
              id="priority"
              type="number"
              min={1}
              max={5}
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="target">Target date</Label>
            <Input
              id="target"
              type="date"
              value={targetDate}
              onChange={(event) => setTargetDate(event.target.value)}
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="measurement">Measurement method</Label>
            <Input
              id="measurement"
              value={measurement}
              onChange={(event) => setMeasurement(event.target.value)}
              placeholder="Sessions logged per week in the habit tracker"
            />
          </div>
          <div className="md:col-span-2">
            <Button type="submit" disabled={createGoal.isPending}>
              Create goal
            </Button>
          </div>
        </form>
      </SectionCard>

      {goals.isLoading ? <Loading rows={4} /> : null}
      {goals.error ? <ErrorState message={errorMessage(goals.error)} /> : null}

      {goals.data?.data.length === 0 ? (
        <EmptyState
          title="No goals yet"
          description="Create one outcome you are willing to measure honestly."
        />
      ) : null}

      <div className="space-y-3">
        {goals.data?.data.map((goal) => {
          const isOpen = expanded === goal.id
          return (
            <div key={goal.id} className="rounded-lg border">
              <button
                type="button"
                className="flex w-full items-center gap-3 p-4 text-left"
                onClick={() => setExpanded(isOpen ? null : goal.id)}
              >
                {isOpen ? (
                  <ChevronDown className="size-4 shrink-0" />
                ) : (
                  <ChevronRight className="size-4 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{goal.title}</p>
                  <p className="text-muted-foreground text-xs">
                    {goal.goal_type} · priority {goal.priority} · target{" "}
                    {formatDate(goal.target_date)}
                  </p>
                </div>
                <StatusBadge status={goal.status} />
              </button>

              {isOpen ? (
                <div className="space-y-4 border-t p-4">
                  {detail.isLoading ? <Loading rows={2} /> : null}
                  {detail.data ? (
                    <>
                      <div className="flex flex-wrap gap-2">
                        {["active", "paused", "cancelled"].map((status) => (
                          <Button
                            key={status}
                            size="sm"
                            variant={goal.status === status ? "default" : "outline"}
                            onClick={() => setStatus.mutate({ id: goal.id, status })}
                          >
                            {status}
                          </Button>
                        ))}
                      </div>

                      <div>
                        <p className="mb-2 text-sm font-medium">Milestones</p>
                        {detail.data.milestones.length === 0 ? (
                          <p className="text-muted-foreground text-sm">
                            No milestones yet.
                          </p>
                        ) : (
                          <ul className="space-y-2">
                            {detail.data.milestones.map((milestone) => (
                              <li
                                key={milestone.id}
                                className="flex items-center justify-between gap-3 text-sm"
                              >
                                <span>{milestone.title}</span>
                                <div className="flex items-center gap-2">
                                  <StatusBadge status={milestone.status} />
                                  {milestone.status !== "completed" ? (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() =>
                                        completeMilestone.mutate(milestone.id)
                                      }
                                    >
                                      Complete
                                    </Button>
                                  ) : null}
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                        <div className="mt-3 flex gap-2">
                          <Input
                            value={milestoneTitle}
                            onChange={(event) => setMilestoneTitle(event.target.value)}
                            placeholder="New milestone"
                          />
                          <Button
                            variant="outline"
                            onClick={() => addMilestone.mutate(goal.id)}
                          >
                            Add
                          </Button>
                        </div>
                      </div>

                      <Separator />

                      <div className="space-y-2">
                        <Label htmlFor={`evidence-${goal.id}`}>
                          Completion evidence
                        </Label>
                        <Textarea
                          id={`evidence-${goal.id}`}
                          value={evidence}
                          onChange={(event) => setEvidence(event.target.value)}
                          placeholder="What proves this is done?"
                        />
                        <Button
                          size="sm"
                          disabled={!evidence.trim()}
                          onClick={() => completeGoal.mutate(goal.id)}
                        >
                          Mark complete
                        </Button>
                      </div>
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </>
  )
}
