import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ShieldCheck, Sparkles } from "lucide-react"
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
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import api, { errorMessage } from "@/lib/api"
import { formatDate } from "@/lib/format"
import type {
  CoachRunResult,
  ContextPreview,
  Page,
  Recommendation,
} from "@/types/api"

export function CoachPage() {
  const queryClient = useQueryClient()
  const [focus, setFocus] = useState("")
  const [includeJournal, setIncludeJournal] = useState(false)
  const [maxRecommendations, setMaxRecommendations] = useState("3")
  const [noteFor, setNoteFor] = useState<string | null>(null)
  const [note, setNote] = useState("")
  const [outcomeFor, setOutcomeFor] = useState<string | null>(null)
  const [outcome, setOutcome] = useState("")

  const preview = useQuery({
    queryKey: ["coach", "context"],
    queryFn: async () => (await api.get<ContextPreview>("/coach/context-preview")).data,
  })
  const recommendations = useQuery({
    queryKey: ["recommendations"],
    queryFn: async () =>
      (await api.get<Page<Recommendation>>("/recommendations")).data,
  })

  const run = useMutation({
    mutationFn: async () =>
      (
        await api.post<CoachRunResult>("/coach/run", {
          focus: focus || null,
          include_journal: includeJournal,
          max_recommendations: Number(maxRecommendations),
        })
      ).data,
    onSuccess: (result) => {
      if (result.available) {
        toast.success(result.message)
      } else {
        toast.info(result.message)
      }
      queryClient.invalidateQueries({ queryKey: ["recommendations"] })
      queryClient.invalidateQueries({ queryKey: ["coach", "context"] })
      queryClient.invalidateQueries({ queryKey: ["dashboard"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const decide = useMutation({
    mutationFn: async ({
      id,
      status,
      reason,
    }: {
      id: string
      status: string
      reason?: string
    }) => api.patch(`/recommendations/${id}/decision`, { status, note: reason }),
    onSuccess: () => {
      toast.success("Decision recorded")
      setNoteFor(null)
      setNote("")
      queryClient.invalidateQueries({ queryKey: ["recommendations"] })
      queryClient.invalidateQueries({ queryKey: ["dashboard"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const evaluate = useMutation({
    mutationFn: async ({ id, result }: { id: string; result: string }) =>
      api.patch(`/recommendations/${id}/evaluate`, { outcome: result }),
    onSuccess: () => {
      toast.success("Evaluation recorded")
      setOutcomeFor(null)
      setOutcome("")
      queryClient.invalidateQueries({ queryKey: ["recommendations"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const aiDisabled = preview.data?.ai_mode === "disabled"

  return (
    <>
      <PageHeader
        title="Growth companion"
        description="A strict, evidence-bound coach. It proposes; you decide. Nothing here changes your goals on its own."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <SectionCard
            title="Request a coaching pass"
            description="The model only sees the records summarised on the right."
          >
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="focus">What should it examine?</Label>
                <Textarea
                  id="focus"
                  value={focus}
                  onChange={(event) => setFocus(event.target.value)}
                  placeholder="Why am I consistently missing learning commitments?"
                />
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-32 space-y-1.5">
                  <Label htmlFor="max">Proposals</Label>
                  <Input
                    id="max"
                    type="number"
                    min={1}
                    max={5}
                    value={maxRecommendations}
                    onChange={(event) => setMaxRecommendations(event.target.value)}
                  />
                </div>
                <label className="flex items-center gap-2 pb-2 text-sm">
                  <Checkbox
                    checked={includeJournal}
                    onCheckedChange={(value) => setIncludeJournal(Boolean(value))}
                  />
                  Include journal entries you allowed
                </label>
                <Button onClick={() => run.mutate()} disabled={run.isPending}>
                  <Sparkles /> {run.isPending ? "Thinking…" : "Request coaching"}
                </Button>
              </div>
              {aiDisabled ? (
                <p className="text-muted-foreground text-sm">
                  AI is disabled. Enable a provider in Settings when you want
                  recommendations; the rest of Personal OS works without it.
                </p>
              ) : null}
              {run.data ? (
                <p className="bg-muted/50 rounded-md p-3 text-sm">{run.data.message}</p>
              ) : null}
            </div>
          </SectionCard>

          {recommendations.isLoading ? <Loading rows={3} /> : null}
          {recommendations.error ? (
            <ErrorState message={errorMessage(recommendations.error)} />
          ) : null}
          {recommendations.data?.data.length === 0 ? (
            <EmptyState
              title="No recommendations yet"
              description="When there is enough recorded evidence, a coaching pass can propose a specific intervention."
            />
          ) : null}

          <div className="space-y-3">
            {recommendations.data?.data.map((recommendation) => (
              <article key={recommendation.id} className="rounded-lg border p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-medium">
                    {recommendation.recommended_action}
                  </p>
                  <StatusBadge status={recommendation.status} />
                </div>

                <dl className="mt-3 space-y-2 text-sm">
                  <div>
                    <dt className="text-muted-foreground text-xs uppercase tracking-wide">
                      Observation
                    </dt>
                    <dd>{recommendation.observation}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs uppercase tracking-wide">
                      Evidence
                    </dt>
                    <dd>{recommendation.evidence}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs uppercase tracking-wide">
                      Interpretation (hypothesis)
                    </dt>
                    <dd>{recommendation.interpretation}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs uppercase tracking-wide">
                      Expected outcome
                    </dt>
                    <dd>
                      {recommendation.expected_outcome} · evaluate after{" "}
                      {recommendation.evaluation_period_days} days
                    </dd>
                  </div>
                </dl>

                <div className="text-muted-foreground mt-3 flex flex-wrap gap-2 text-xs">
                  {recommendation.evidence_refs.map((ref) => (
                    <span
                      key={`${ref.entity_type}-${ref.entity_id}`}
                      className="bg-muted rounded px-2 py-1"
                    >
                      {ref.summary}
                      {ref.occurred_on ? ` (${formatDate(ref.occurred_on)})` : ""}
                    </span>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {recommendation.status === "proposed" ? (
                    <>
                      <Button
                        size="sm"
                        onClick={() =>
                          decide.mutate({
                            id: recommendation.id,
                            status: "accepted",
                          })
                        }
                      >
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setNoteFor(
                            noteFor === recommendation.id
                              ? null
                              : recommendation.id,
                          )
                        }
                      >
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          decide.mutate({
                            id: recommendation.id,
                            status: "deferred",
                          })
                        }
                      >
                        Defer
                      </Button>
                    </>
                  ) : null}
                  {recommendation.status === "accepted" ||
                  recommendation.status === "scheduled" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        decide.mutate({
                          id: recommendation.id,
                          status: "in_progress",
                        })
                      }
                    >
                      Start
                    </Button>
                  ) : null}
                  {recommendation.status === "in_progress" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setOutcomeFor(
                          outcomeFor === recommendation.id
                            ? null
                            : recommendation.id,
                        )
                      }
                    >
                      Evaluate
                    </Button>
                  ) : null}
                </div>

                {noteFor === recommendation.id ? (
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <div className="min-w-56 flex-1 space-y-1">
                      <Label htmlFor={`note-${recommendation.id}`}>
                        Why are you rejecting it?
                      </Label>
                      <Input
                        id={`note-${recommendation.id}`}
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={!note.trim()}
                      onClick={() =>
                        decide.mutate({
                          id: recommendation.id,
                          status: "rejected",
                          reason: note,
                        })
                      }
                    >
                      Record rejection
                    </Button>
                  </div>
                ) : null}

                {outcomeFor === recommendation.id ? (
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <div className="min-w-56 flex-1 space-y-1">
                      <Label htmlFor={`outcome-${recommendation.id}`}>
                        What actually happened?
                      </Label>
                      <Input
                        id={`outcome-${recommendation.id}`}
                        value={outcome}
                        onChange={(event) => setOutcome(event.target.value)}
                      />
                    </div>
                    <Button
                      size="sm"
                      disabled={!outcome.trim()}
                      onClick={() =>
                        evaluate.mutate({
                          id: recommendation.id,
                          result: outcome,
                        })
                      }
                    >
                      Save evaluation
                    </Button>
                  </div>
                ) : null}

                {recommendation.evaluation_outcome ? (
                  <p className="text-muted-foreground mt-3 text-xs">
                    Outcome: {recommendation.evaluation_outcome}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <SectionCard
            title="Authorised context"
            description="Exactly what the coach may read."
          >
            {preview.isLoading ? <Loading rows={2} /> : null}
            {preview.data ? (
              <ul className="space-y-2 text-sm">
                <li className="flex items-center justify-between">
                  <span>AI mode</span>
                  <StatusBadge
                    status={preview.data.ai_mode === "disabled" ? "draft" : "active"}
                  />
                </li>
                <li className="flex items-center justify-between">
                  <span>Assessed dimensions</span>
                  <span className="tabular-nums">{preview.data.dimension_count}</span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Active goals</span>
                  <span className="tabular-nums">{preview.data.active_goal_count}</span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Habits</span>
                  <span className="tabular-nums">{preview.data.habit_count}</span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Journal entries shared</span>
                  <span className="tabular-nums">
                    {preview.data.journal_entry_count}
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Journal included</span>
                  <span>{preview.data.includes_journal ? "Yes" : "No"}</span>
                </li>
              </ul>
            ) : null}
            <p className="text-muted-foreground mt-4 flex items-start gap-2 text-xs">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" />
              Journal content is excluded unless both the entry and your settings
              allow it.
            </p>
          </SectionCard>
        </div>
      </div>
    </>
  )
}
