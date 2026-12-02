import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import {
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  ScoreValue,
  SectionCard,
  StatusBadge,
} from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Progress } from "@/components/ui/progress"
import api, { errorMessage } from "@/lib/api"
import { formatDate } from "@/lib/format"
import type { Assessment, LifeDimension, Page } from "@/types/api"

export function DimensionsPage() {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<string | null>(null)
  const [score, setScore] = useState("5")
  const [unit, setUnit] = useState("1-10 self rating")
  const [notes, setNotes] = useState("")

  const dimensions = useQuery({
    queryKey: ["dimensions"],
    queryFn: async () => (await api.get<LifeDimension[]>("/dimensions")).data,
  })

  const dimension = dimensions.data?.find((row) => row.id === selected)

  const assessments = useQuery({
    queryKey: ["assessments", dimension?.code],
    enabled: Boolean(dimension?.code),
    queryFn: async () =>
      (
        await api.get<Page<Assessment>>(
          `/dimensions/${dimension?.code}/assessments?include_superseded=true`,
        )
      ).data,
  })

  const createAssessment = useMutation({
    mutationFn: async () =>
      (
        await api.post<Assessment>("/assessments", {
          dimension_id: selected,
          assessment_type: "numeric",
          score: Number(score),
          unit,
          qualitative_notes: notes || null,
        })
      ).data,
    onSuccess: () => {
      toast.success("Assessment recorded")
      setNotes("")
      queryClient.invalidateQueries({ queryKey: ["assessments"] })
      queryClient.invalidateQueries({ queryKey: ["dashboard"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!selected) return
    createAssessment.mutate()
  }

  const active =
    assessments.data?.data.filter((row) => row.status !== "superseded") ?? []
  const superseded =
    assessments.data?.data.filter((row) => row.status === "superseded") ?? []

  return (
    <>
      <PageHeader
        title="Life Dimensions"
        description="Eight dimensions, assessed independently. A number without a definition and a period is not a measurement."
      />

      {dimensions.isLoading ? <Loading rows={3} /> : null}
      {dimensions.error ? (
        <ErrorState message={errorMessage(dimensions.error)} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-2">
          {dimensions.data?.map((row) => (
            <button
              key={row.id}
              type="button"
              onClick={() => setSelected(row.id)}
              className={`hover:bg-accent w-full rounded-lg border p-3 text-left transition-colors ${
                selected === row.id ? "border-primary/50 bg-accent" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-medium">{row.name}</span>
                <span className="text-muted-foreground font-mono text-xs">
                  {row.code}
                </span>
              </div>
              <p className="text-muted-foreground mt-1 line-clamp-2 text-xs">
                {row.description}
              </p>
            </button>
          ))}
        </div>

        <div className="space-y-6">
          {!dimension ? (
            <EmptyState
              title="Select a dimension"
              description="Choose a dimension to see its assessment history and record a new baseline."
            />
          ) : (
            <>
              <SectionCard
                title={`${dimension.name} — record an assessment`}
                description="State the scale explicitly. A 7 out of 10 without a definition is noise."
              >
                <form className="space-y-4" onSubmit={handleSubmit}>
                  <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
                    <div className="space-y-1.5">
                      <Label htmlFor="score">Score</Label>
                      <Input
                        id="score"
                        type="number"
                        min={0}
                        max={10}
                        step={0.5}
                        value={score}
                        onChange={(event) => setScore(event.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="unit">Scale</Label>
                      <Input
                        id="unit"
                        value={unit}
                        onChange={(event) => setUnit(event.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="notes">What does this score mean?</Label>
                    <Textarea
                      id="notes"
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      placeholder="Two sessions completed in three weeks; sleep is the limiting factor."
                    />
                  </div>
                  <Button type="submit" disabled={createAssessment.isPending}>
                    Record assessment
                  </Button>
                </form>
              </SectionCard>

              <SectionCard
                title="Current position"
                description="Confirmed history is immutable. Corrections create a new revision."
              >
                {assessments.isLoading ? <Loading rows={2} /> : null}
                {active.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    No confirmed assessment for this dimension yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-end gap-4">
                      <ScoreValue score={active[0].score} />
                      <div className="text-muted-foreground pb-1 text-xs">
                        <p>{active[0].unit ?? "No scale recorded"}</p>
                        <p>Recorded {formatDate(active[0].created_at)}</p>
                      </div>
                    </div>
                    {active[0].score !== null ? (
                      <Progress value={active[0].score * 10} />
                    ) : null}
                    {active[0].qualitative_notes ? (
                      <p className="text-sm">{active[0].qualitative_notes}</p>
                    ) : null}
                  </div>
                )}

                {active.length > 1 ? (
                  <div className="mt-6 space-y-2">
                    <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                      Previous assessments
                    </p>
                    <ul className="divide-y">
                      {active.slice(1).map((row) => (
                        <li
                          key={row.id}
                          className="flex items-center justify-between gap-3 py-2 text-sm"
                        >
                          <span>{formatDate(row.created_at)}</span>
                          <span className="tabular-nums">{row.score ?? "—"}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {superseded.length > 0 ? (
                  <div className="mt-6 space-y-2">
                    <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                      Superseded history
                    </p>
                    <ul className="space-y-2">
                      {superseded.map((row) => (
                        <li key={row.id} className="flex items-center gap-2 text-sm">
                          <StatusBadge status={row.status} />
                          <span className="tabular-nums">{row.score ?? "—"}</span>
                          <span className="text-muted-foreground text-xs">
                            {row.supersede_reason ?? ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </SectionCard>
            </>
          )}
        </div>
      </div>
    </>
  )
}
