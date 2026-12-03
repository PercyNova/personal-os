import { useQuery } from "@tanstack/react-query"
import { ArrowRight, Sparkles } from "lucide-react"
import { Link } from "react-router-dom"

import {
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  SectionCard,
  StatCard,
  StatusBadge,
} from "@/components/common"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import api, { errorMessage } from "@/lib/api"
import { formatDate, formatPercent } from "@/lib/format"
import type { DashboardSummary, Profile } from "@/types/api"

export function DashboardPage() {
  const dashboard = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () =>
      (await api.get<DashboardSummary>("/analytics/dashboard")).data,
  })
  const profile = useQuery({
    queryKey: ["profile"],
    queryFn: async () => (await api.get<Profile>("/profile")).data,
  })

  const needsOnboarding = profile.data && !profile.data.onboarding_completed_at

  return (
    <>
      <PageHeader
        title="Your life, in progress."
        description="A clear view of where you are, what matters today, and the small steps moving you forward."
        actions={
          <Button asChild variant="outline" className="rounded-full border-primary/25 bg-card/70">
            <Link to="/coach">
              <Sparkles /> Growth companion
            </Link>
          </Button>
        }
      />

      {needsOnboarding ? (
        <div className="border-primary/30 bg-primary/5 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium">Your baseline is incomplete</p>
            <p className="text-muted-foreground text-sm">
              Onboarding saves as you go, so you can stop and resume.
            </p>
          </div>
          <Button asChild>
            <Link to="/onboarding">
              Continue setup <ArrowRight />
            </Link>
          </Button>
        </div>
      ) : null}

      {dashboard.isLoading ? <Loading rows={4} /> : null}
      {dashboard.error ? (
        <ErrorState
          message={errorMessage(dashboard.error)}
          retry={() => dashboard.refetch()}
        />
      ) : null}

      {dashboard.data ? (
        <>
          <div className="dashboard-stats grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Active goals" value={dashboard.data.active_goals} />
            <StatCard
              label="Consistency (7 days)"
              value={formatPercent(dashboard.data.consistency_7d)}
              progress={dashboard.data.consistency_7d}
              hint="Skips are excluded, not counted as failures."
            />
            <StatCard
              label="Today's habits"
              value={`${dashboard.data.habits_completed_today}/${dashboard.data.habits_due_today}`}
              progress={
                dashboard.data.habits_due_today
                  ? (dashboard.data.habits_completed_today /
                      dashboard.data.habits_due_today) *
                    100
                  : 0
              }
            />
            <StatCard
              label="Proposed interventions"
              value={dashboard.data.pending_recommendations}
              hint="Nothing becomes a commitment until you accept it."
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <SectionCard
              title="Development overview"
              description="Latest confirmed assessment per dimension."
            >
              <div className="space-y-4">
                {dashboard.data.dimensions.map((dimension, index) => (
                  <div key={dimension.dimension_id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium">
                        <span className="text-muted-foreground mr-2 font-mono text-[10px]">
                          {dimension.code}
                        </span>
                        {dimension.name}
                      </span>
                      <span className="tabular-nums font-medium">
                        {dimension.latest_score ?? "—"}
                        {dimension.delta !== null ? (
                          <span
                            className={
                              dimension.delta >= 0
                                ? "ml-2 text-xs text-emerald-600 dark:text-emerald-400"
                                : "ml-2 text-xs text-amber-600 dark:text-amber-400"
                            }
                          >
                            {dimension.delta > 0 ? "+" : ""}
                            {dimension.delta}
                          </span>
                        ) : null}
                      </span>
                    </div>
                    <Progress
                      value={
                        dimension.latest_score !== null
                          ? dimension.latest_score * 10
                          : 0
                      }
                      className={`h-2 dimension-progress dimension-progress-${index % 8}`}
                    />
                  </div>
                ))}
              </div>
            </SectionCard>

            <div className="space-y-6">
              <SectionCard
                title="Focus goals"
                description="Highest priority active commitments."
                actions={
                  <Button asChild variant="ghost" size="sm" className="rounded-full text-primary">
                    <Link to="/goals">All goals</Link>
                  </Button>
                }
              >
                {dashboard.data.focus_goals.length === 0 ? (
                  <EmptyState
                    title="No active goals"
                    description="A goal makes the rest of the system meaningful. Start with one."
                    action={
                      <Button asChild size="sm">
                        <Link to="/goals">Create a goal</Link>
                      </Button>
                    }
                  />
                ) : (
                  <ul className="divide-y divide-border/70">
                    {dashboard.data.focus_goals.map((goal) => (
                      <li
                        key={goal.id}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{goal.title}</p>
                          <p className="text-muted-foreground text-xs">
                            Target {formatDate(goal.target_date)} · priority{" "}
                            {goal.priority}
                          </p>
                        </div>
                        <StatusBadge status={goal.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </SectionCard>

              <SectionCard
                title="Upcoming milestones"
                description="Checkpoints with a due date."
              >
                {dashboard.data.upcoming_milestones.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    No dated milestones yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-border/70">
                    {dashboard.data.upcoming_milestones.map((milestone) => (
                      <li
                        key={milestone.id}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <span className="truncate text-sm">{milestone.title}</span>
                        <span className="text-muted-foreground text-xs">
                          {formatDate(milestone.due_date)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionCard>
            </div>
          </div>

          <SectionCard
            title="Quick actions"
            description="Record evidence while it is fresh."
          >
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" className="rounded-full bg-card/70">
                <Link to="/habits">Log a habit</Link>
              </Button>
              <Button asChild variant="outline" className="rounded-full bg-card/70">
                <Link to="/journal">Write a journal entry</Link>
              </Button>
              <Button asChild variant="outline" className="rounded-full bg-card/70">
                <Link to="/goals">Create a goal</Link>
              </Button>
              <Button asChild variant="outline" className="rounded-full bg-card/70">
                <Link to="/reviews">Run a review</Link>
              </Button>
            </div>
          </SectionCard>
        </>
      ) : null}
    </>
  )
}
