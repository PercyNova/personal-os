import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { Activity, ArrowRight, BookOpen, CheckCircle2, Circle, Dumbbell, Flag, Heart, Plus, Sparkles, Wallet } from "lucide-react"
import { Link } from "react-router-dom"

import { EmptyState, ErrorState, Loading, PageHeader, SectionCard, StatCard, StatusBadge } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import api, { errorMessage } from "@/lib/api"
import { formatDate, formatPercent, today } from "@/lib/format"
import type {
  DashboardSummary, FinanceBudgetSummary, FinanceOverview, FinanceRecurringSummary,
  Goal, HabitWithStats, HealthOverview, Page, Profile, Project, UserSettings,
} from "@/types/api"

const money = (value: string | number | null | undefined) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 0 }).format(Number(value ?? 0))

const visible = (settings: UserSettings | undefined, key: string) =>
  !settings?.hidden_pages?.includes(key)

const isOpenGoal = (goal: Goal) => ["active", "planned"].includes(goal.status)

export function DashboardPage() {
  const dashboard = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => (await api.get<DashboardSummary>("/analytics/dashboard")).data,
  })
  const profile = useQuery({
    queryKey: ["profile"],
    queryFn: async () => (await api.get<Profile>("/profile")).data,
  })
  const settings = useQuery({
    queryKey: ["settings"],
    queryFn: async () => (await api.get<UserSettings>("/settings")).data,
  })

  const showFinance = visible(settings.data, "finance")
  const showHealth = visible(settings.data, "health")
  const showProjects = visible(settings.data, "projects")
  const showGoals = visible(settings.data, "goals")
  const showHabits = visible(settings.data, "habits")
  const showDimensions = visible(settings.data, "dimensions")
  const showFood = visible(settings.data, "food")

  const habits = useQuery({
    queryKey: ["habits", "today"],
    enabled: showHabits,
    queryFn: async () => (await api.get<HabitWithStats[]>("/habits/today")).data,
  })
  const goals = useQuery({
    queryKey: ["goals", "dashboard"],
    enabled: showGoals,
    queryFn: async () => (await api.get<Page<Goal>>("/goals")).data,
  })
  const projects = useQuery({
    queryKey: ["projects"],
    enabled: showProjects,
    queryFn: async () => (await api.get<Page<Project>>("/projects")).data,
  })
  const finance = useQuery({
    queryKey: ["finance-overview"],
    enabled: showFinance,
    queryFn: async () => (await api.get<FinanceOverview>("/finance/overview")).data,
  })
  const recurring = useQuery({
    queryKey: ["finance-recurring-summary"],
    enabled: showFinance,
    queryFn: async () => (await api.get<FinanceRecurringSummary>("/finance/recurring/summary")).data,
  })
  const month = useMemo(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
  }, [])
  const budgets = useQuery({
    queryKey: ["finance-budgets", month],
    enabled: showFinance,
    queryFn: async () => (await api.get<FinanceBudgetSummary>(`/finance/budgets?month_start=${month}`)).data,
  })
  const health = useQuery({
    queryKey: ["health-overview"],
    enabled: showHealth,
    queryFn: async () => (await api.get<HealthOverview>("/health/overview")).data,
  })

  const todayHabits = habits.data ?? []
  const habitsDone = todayHabits.filter((habit) => habit.today_status === "completed").length
  const allGoals = goals.data?.data ?? []
  const activeGoals = allGoals.filter(isOpenGoal)
  const projectsList = projects.data?.data ?? []
  const activeProjects = projectsList.filter((project) => project.status === "active")
  const projectTasks = projectsList.reduce((sum, project) => sum + project.task_count, 0)
  const completedTasks = projectsList.reduce((sum, project) => sum + project.tasks_done, 0)
  const dueGoals = activeGoals.filter((goal) => goal.target_date && goal.target_date >= today())
    .sort((a, b) => (a.target_date ?? "").localeCompare(b.target_date ?? "")).slice(0, 4)
  const overdueGoals = activeGoals.filter((goal) => goal.target_date && goal.target_date < today())
  const dimensions = dashboard.data?.dimensions ?? []
  const assessedDimensions = dimensions.filter((item) => item.latest_score !== null).length
  const currentWeight = health.data?.latest_weight?.value
  const targetWeight = health.data?.profile.goal_weight_kg ?? 90
  const weightRemaining = currentWeight == null ? null : Math.abs(currentWeight - targetWeight)
  const budgetSpent = Number(budgets.data?.total_spent ?? 0)
  const budgetAvailable = Number(budgets.data?.total_available ?? 0)
  const budgetPercent = budgetAvailable > 0 ? Math.min(100, budgetSpent / budgetAvailable * 100) : 0
  const needsOnboarding = profile.data && !profile.data.onboarding_completed_at

  return (
    <div className="space-y-4 sm:space-y-4">
      <PageHeader
        title="Your life, in progress."
        description={`A clear view of what needs attention today and how your bigger priorities are moving. · ${new Date().toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" })}`}
        actions={<Button asChild size="sm"><Link to="/coach"><Sparkles className="mr-2 size-4" />Growth companion</Link></Button>}
      />

      {needsOnboarding ? (
        <div className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="text-sm font-medium">Your baseline is incomplete</p><p className="text-muted-foreground text-sm">Continue setting up your personal starting point.</p></div>
          <Button asChild size="sm"><Link to="/onboarding">Continue setup <ArrowRight className="ml-2 size-4" /></Link></Button>
        </div>
      ) : null}

      {dashboard.isLoading || settings.isLoading ? <Loading rows={4} /> : null}
      {dashboard.error ? <ErrorState message={errorMessage(dashboard.error)} retry={() => dashboard.refetch()} /> : null}

      {dashboard.data ? <>
        <section className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {showHabits ? <StatCard label="Habits today" value={`${habitsDone}/${todayHabits.length || dashboard.data.habits_due_today}`} hint={todayHabits.length ? "Completed today" : "Scheduled today"} progress={todayHabits.length ? habitsDone / todayHabits.length * 100 : 0} /> : null}
          {showGoals ? <StatCard label="Active goals" value={String(activeGoals.length || dashboard.data.active_goals)} hint={`${overdueGoals.length} overdue`} /> : null}
          {showProjects ? <StatCard label="Active projects" value={String(activeProjects.length)} hint={`${completedTasks}/${projectTasks} tasks complete`} progress={projectTasks ? completedTasks / projectTasks * 100 : 0} /> : null}
          {showDimensions ? <StatCard label="Dimensions assessed" value={`${assessedDimensions}/${dimensions.length}`} hint="Current life overview" /> : null}
          {showFinance && finance.data ? <StatCard label="Net worth" value={money(finance.data.net_worth)} hint={`${money(finance.data.month_net)} net this month`} /> : null}
          {showHealth && health.data ? <StatCard label="Weight" value={currentWeight == null ? "—" : `${currentWeight.toFixed(1)} kg`} hint={weightRemaining == null ? "Add a measurement" : `${weightRemaining.toFixed(1)} kg from ${targetWeight} kg target`} /> : null}
          <StatCard label="7-day consistency" value={formatPercent(dashboard.data.consistency_7d)} progress={dashboard.data.consistency_7d} hint="Skipped days are excluded" />
          <StatCard label="Journal today" value={dashboard.data.journal_logged_today ? "Logged" : "Not yet"} hint="A moment to reflect" />
        </section>

        <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,.75fr)]">
          {showHabits ? <SectionCard title="Today" description="A simple checklist of what you planned to do today." actions={<Button asChild size="sm" variant="ghost"><Link to="/habits">Open habits <ArrowRight className="ml-1 size-3" /></Link></Button>}>
            {habits.isLoading ? <Loading rows={3} /> : habits.error ? <ErrorState message={errorMessage(habits.error)} retry={() => habits.refetch()} /> : todayHabits.length ? <div className="space-y-2">
              <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground"><span>{habitsDone} of {todayHabits.length} completed</span><span>{Math.round(habitsDone / todayHabits.length * 100)}%</span></div>
              <Progress value={habitsDone / todayHabits.length * 100} />
              {todayHabits.slice(0, 6).map((habit) => <div key={habit.id} className="flex items-center gap-2 rounded-lg border border-border/60 p-2.5">
                {habit.today_status === "completed" ? <CheckCircle2 className="size-4 shrink-0 text-primary" /> : <Circle className="text-muted-foreground size-4 shrink-0" />}
                <span className={`min-w-0 flex-1 truncate text-sm ${habit.today_status === "completed" ? "text-muted-foreground line-through" : "font-medium"}`}>{habit.title}</span>
                {habit.today_status && habit.today_status !== "completed" ? <StatusBadge status={habit.today_status} /> : null}
              </div>)}
              {todayHabits.length > 6 ? <p className="text-xs text-muted-foreground">+{todayHabits.length - 6} more scheduled today</p> : null}
            </div> : <EmptyState title="No habits scheduled" description="You have room in the day. Add a routine when you are ready." action={<Button asChild size="sm"><Link to="/habits">Manage habits</Link></Button>} />}
          </SectionCard> : null}

          {showGoals ? <SectionCard title="Goals needing attention" description="Upcoming targets and priorities." actions={<Button asChild size="sm" variant="ghost"><Link to="/goals">All goals <ArrowRight className="ml-1 size-3" /></Link></Button>}>
            {goals.isLoading ? <Loading rows={3} /> : goals.error ? <ErrorState message={errorMessage(goals.error)} retry={() => goals.refetch()} /> : <>
              {overdueGoals.length ? <div className="mb-3 rounded-lg bg-destructive/5 p-3 text-sm"><span className="font-semibold text-destructive">{overdueGoals.length} overdue goal(s)</span><span className="text-muted-foreground"> need a revised plan or date.</span></div> : null}
              {dueGoals.length ? <div className="divide-y">{dueGoals.map((goal) => <div key={goal.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{goal.title}</p><p className="text-muted-foreground text-xs">Target {formatDate(goal.target_date)} · priority {goal.priority}</p></div><StatusBadge status={goal.status} /></div>)}</div> : <EmptyState title="No upcoming goal dates" description="Add target dates to the goals you want to keep moving." />}
            </>}
          </SectionCard> : null}

          {showDimensions ? <SectionCard title="Life dimensions" description="Your eight areas of life, assessed on their own scales." actions={<Button asChild size="sm" variant="ghost"><Link to="/dimensions">Explore <ArrowRight className="ml-1 size-3" /></Link></Button>}>
            {dimensions.length ? <div className="grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2">{dimensions.map((item) => <div key={item.dimension_id} className="min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs"><span className="truncate font-medium">{item.name}</span><span className="shrink-0 tabular-nums">{item.latest_score ?? "—"}{item.delta !== null ? <span className={`ml-1 ${item.delta >= 0 ? "text-[var(--success)]" : "text-[var(--warning)]"}`}>{item.delta > 0 ? "+" : ""}{item.delta}</span> : null}</span></div>
              <Progress value={item.latest_score == null ? 0 : Math.max(0, Math.min(100, item.latest_score * 10))} className="h-1.5" />
            </div>)}</div> : <EmptyState title="No dimensions yet" description="Assess your life areas to create a baseline." />}
          </SectionCard> : null}

          {showProjects ? <SectionCard title="Projects in motion" description="Track delivery and keep bigger ambitions moving." actions={<Button asChild size="sm" variant="ghost"><Link to="/projects">All projects <ArrowRight className="ml-1 size-3" /></Link></Button>}>
            {projects.isLoading ? <Loading rows={3} /> : projects.error ? <ErrorState message={errorMessage(projects.error)} retry={() => projects.refetch()} /> : activeProjects.length ? <div className="space-y-3">{activeProjects.slice(0, 4).map((project) => {
              const progress = project.task_count ? Math.round(project.tasks_done / project.task_count * 100) : 0
              return <div key={project.id} className="space-y-1.5"><div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-medium">{project.title}</span><span className="text-muted-foreground text-xs tabular-nums">{progress}%</span></div><Progress value={progress} /></div>
            })}</div> : <EmptyState title="No active projects" description="Create a project when a goal needs several coordinated steps." action={<Button asChild size="sm"><Link to="/projects">Open projects</Link></Button>} />}
          </SectionCard> : null}

          {showFinance ? <SectionCard title="Money this month" description="A quick read on cash flow and commitments." actions={<Button asChild size="sm" variant="ghost"><Link to="/finance">Finance <ArrowRight className="ml-1 size-3" /></Link></Button>}>
            {finance.isLoading || budgets.isLoading || recurring.isLoading ? <Loading rows={3} /> : finance.error ? <ErrorState message={errorMessage(finance.error)} retry={() => finance.refetch()} /> : finance.data ? <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2"><div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Income</p><p className="mt-1 text-base font-semibold tabular-nums">{money(finance.data.month_income)}</p></div><div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Spending</p><p className="mt-1 text-base font-semibold tabular-nums">{money(finance.data.month_spending)}</p></div></div>
              {budgets.data && budgets.data.budgets.length ? <div><div className="mb-1 flex justify-between gap-2 text-xs"><span className="text-muted-foreground">Budget used</span><span className="font-medium tabular-nums">{money(budgetSpent)} / {money(budgetAvailable)}</span></div><Progress value={budgetPercent} /></div> : <p className="text-xs text-muted-foreground">No monthly budgets set up yet.</p>}
              <div className="flex flex-wrap justify-between gap-2 border-t pt-3 text-xs"><span className="text-muted-foreground">Recurring monthly commitments</span><strong>{money(recurring.data?.monthly_commitment)}</strong></div>
            </div> : <EmptyState title="No finance data yet" description="Add accounts and transactions to build your financial picture." action={<Button asChild size="sm"><Link to="/finance">Set up Finance</Link></Button>} />}
          </SectionCard> : null}

          {showHealth ? <SectionCard title="Health snapshot" description="Your latest measurement and recovery signals." actions={<Button asChild size="sm" variant="ghost"><Link to="/health">Health <ArrowRight className="ml-1 size-3" /></Link></Button>}>
            {health.isLoading ? <Loading rows={2} /> : health.error ? <ErrorState message={errorMessage(health.error)} retry={() => health.refetch()} /> : <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Weight</p><p className="mt-1 text-lg font-semibold tabular-nums">{currentWeight == null ? "—" : `${currentWeight.toFixed(1)} kg`}</p><p className="text-muted-foreground text-[11px]">Target {targetWeight ?? "—"} kg</p></div>
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Sleep average</p><p className="mt-1 text-lg font-semibold tabular-nums">{health.data?.average_sleep_7d == null ? "—" : `${health.data.average_sleep_7d} h`}</p><p className="text-muted-foreground text-[11px]">Last 7 days</p></div>
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Latest workout</p><p className="mt-1 truncate text-sm font-semibold">{health.data?.last_workout?.title ?? "—"}</p><p className="text-muted-foreground text-[11px]">{health.data?.last_workout ? formatDate(health.data.last_workout.performed_at) : "Import from Hevy"}</p></div>
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Resting heart rate</p><p className="mt-1 text-lg font-semibold tabular-nums">{health.data?.average_resting_heart_rate_7d == null ? "—" : `${health.data.average_resting_heart_rate_7d} bpm`}</p><p className="text-muted-foreground text-[11px]">7-day average</p></div>
            </div>}
            <div className="mt-3 flex flex-wrap gap-2"><Button asChild size="sm" variant="outline"><Link to="/health/fitness"><Dumbbell className="mr-1 size-3" />Fitness</Link></Button>{showFood ? <Button asChild size="sm" variant="outline"><Link to="/health/food">Food library</Link></Button> : null}</div>
          </SectionCard> : null}
        </div>

        <SectionCard title="Quick actions" description="Capture progress without navigating through the whole workspace.">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {showHabits ? <Button asChild variant="outline" className="h-auto justify-start py-3"><Link to="/habits"><CheckCircle2 className="mr-2 size-4" />Log a habit</Link></Button> : null}
            {showGoals ? <Button asChild variant="outline" className="h-auto justify-start py-3"><Link to="/goals"><Flag className="mr-2 size-4" />Update a goal</Link></Button> : null}
            <Button asChild variant="outline" className="h-auto justify-start py-3"><Link to="/journal"><BookOpen className="mr-2 size-4" />Write a journal</Link></Button>
            <Button asChild variant="outline" className="h-auto justify-start py-3"><Link to="/reviews"><Heart className="mr-2 size-4" />Run a review</Link></Button>
            {showProjects ? <Button asChild variant="outline" className="h-auto justify-start py-3"><Link to="/projects"><Plus className="mr-2 size-4" />Open a project</Link></Button> : null}
            {showFinance ? <Button asChild variant="outline" className="h-auto justify-start py-3"><Link to="/finance/transactions"><Wallet className="mr-2 size-4" />Add transaction</Link></Button> : null}
            {showHealth ? <Button asChild variant="outline" className="h-auto justify-start py-3"><Link to="/health"><Activity className="mr-2 size-4" />Log a measurement</Link></Button> : null}
          </div>
        </SectionCard>
      </> : null}
    </div>
  )
}
