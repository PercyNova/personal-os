import { useState } from "react"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import api, { errorMessage } from "@/lib/api"
import { daysAgo, formatDate, humanise, today } from "@/lib/format"
import type { Page, Review } from "@/types/api"

const PERIODS = ["daily", "weekly", "monthly", "quarterly", "annual"]

export function ReviewsPage() {
  const queryClient = useQueryClient()
  const [periodType, setPeriodType] = useState("weekly")
  const [start, setStart] = useState(daysAgo(6))
  const [end, setEnd] = useState(today())

  const reviews = useQuery({
    queryKey: ["reviews"],
    queryFn: async () => (await api.get<Page<Review>>("/reviews")).data,
  })

  const generate = useMutation({
    mutationFn: async () =>
      (
        await api.post<Review>("/reviews", {
          period_type: periodType,
          period_start: start,
          period_end: end,
        })
      ).data,
    onSuccess: () => {
      toast.success("Review generated")
      queryClient.invalidateQueries({ queryKey: ["reviews"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/reviews/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reviews"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  return (
    <>
      <PageHeader
        title="Reviews"
        description="Consolidated findings, not a summary of activity. Generated from your records without AI, so it always works."
      />

      <SectionCard title="Generate a review" description="Findings point at something you can act on.">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40 space-y-1.5">
            <Label>Period</Label>
            <Select value={periodType} onValueChange={setPeriodType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIODS.map((period) => (
                  <SelectItem key={period} value={period}>
                    {humanise(period)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="review-start">Start</Label>
            <Input
              id="review-start"
              type="date"
              value={start}
              onChange={(event) => setStart(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="review-end">End</Label>
            <Input
              id="review-end"
              type="date"
              value={end}
              onChange={(event) => setEnd(event.target.value)}
            />
          </div>
          <Button onClick={() => generate.mutate()} disabled={generate.isPending}>
            Generate review
          </Button>
        </div>
      </SectionCard>

      {reviews.isLoading ? <Loading rows={3} /> : null}
      {reviews.error ? <ErrorState message={errorMessage(reviews.error)} /> : null}

      {reviews.data?.data.length === 0 ? (
        <EmptyState
          title="No reviews yet"
          description="A weekly review is enough to catch drift before it becomes a pattern."
        />
      ) : null}

      <div className="space-y-3">
        {reviews.data?.data.map((review) => (
          <article key={review.id} className="rounded-lg border p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-medium capitalize">
                  {review.period_type} review
                </p>
                <p className="text-muted-foreground text-xs">
                  {formatDate(review.period_start)} – {formatDate(review.period_end)}
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => remove.mutate(review.id)}>
                Delete
              </Button>
            </div>
            <p className="mt-3 text-sm">{review.summary}</p>
            {review.findings.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {review.findings.map((finding, index) => (
                  <li key={index} className="bg-muted/40 rounded-md p-3 text-sm">
                    <div className="mb-1 flex items-center gap-2">
                      <StatusBadge
                        status={finding.severity === "positive" ? "completed" : "paused"}
                      />
                      <span className="text-muted-foreground text-xs uppercase tracking-wide">
                        {finding.area}
                      </span>
                    </div>
                    <p>{finding.finding}</p>
                    <p className="text-muted-foreground mt-1 text-xs">
                      {finding.suggested_action}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground mt-2 text-sm">
                No findings in this period.
              </p>
            )}
          </article>
        ))}
      </div>
    </>
  )
}
