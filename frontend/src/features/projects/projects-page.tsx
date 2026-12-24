import { useMemo, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CalendarClock, CheckCircle2, ChevronDown, ChevronRight, CircleAlert, ListChecks, Plus, Search, Target } from "lucide-react"
import { toast } from "sonner"
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

import { EmptyState, ErrorState, Loading, PageHeader, SectionCard, StatCard, StatusBadge } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import api, { errorMessage } from "@/lib/api"
import { formatDate } from "@/lib/format"
import type { Goal, Page, Project, ProjectDetail } from "@/types/api"

const STATUS_LABELS: Record<string, string> = {
  planned: "Planned",
  active: "Active",
  paused: "Paused",
  completed: "Completed",
  cancelled: "Cancelled",
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
}

const CHART_COLORS = ["hsl(var(--primary))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--muted-foreground))", "hsl(var(--chart-5))"]

export function ProjectsPage() {
  const queryClient = useQueryClient()
  const [expanded, setExpanded] = useState<string | null>(null)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [startDate, setStartDate] = useState("")
  const [targetDate, setTargetDate] = useState("")
  const [projectStatus, setProjectStatus] = useState("active")
  const [goalIds, setGoalIds] = useState<string[]>([])
  const [taskTitle, setTaskTitle] = useState("")
  const [taskDueDate, setTaskDueDate] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [search, setSearch] = useState("")
  const [showCreate, setShowCreate] = useState(false)

  const projects = useQuery({
    queryKey: ["projects"],
    queryFn: async () => (await api.get<Page<Project>>("/projects")).data,
  })
  const goals = useQuery({
    queryKey: ["goals", "project-linking"],
    queryFn: async () => (await api.get<Page<Goal>>("/goals")).data,
  })
  const detail = useQuery({
    queryKey: ["project", expanded],
    enabled: Boolean(expanded),
    queryFn: async () => (await api.get<ProjectDetail>(`/projects/${expanded}`)).data,
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["projects"] })
    queryClient.invalidateQueries({ queryKey: ["project", expanded] })
  }

  const createProject = useMutation({
    mutationFn: async () => api.post("/projects", {
      title: title.trim(),
      description: description.trim() || null,
      start_date: startDate || null,
      target_date: targetDate || null,
      status: projectStatus,
      goal_ids: goalIds,
    }),
    onSuccess: () => {
      toast.success("Project created")
      setTitle("")
      setDescription("")
      setStartDate("")
      setTargetDate("")
      setProjectStatus("active")
      setGoalIds([])
      setShowCreate(false)
      invalidate()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const addTask = useMutation({
    mutationFn: async (projectId: string) => api.post(`/projects/${projectId}/tasks`, {
      title: taskTitle.trim(),
      due_date: taskDueDate || null,
    }),
    onSuccess: () => {
      setTaskTitle("")
      setTaskDueDate("")
      invalidate()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const updateTask = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) =>
      api.patch(`/tasks/${id}`, { status }),
    onSuccess: invalidate,
    onError: (error) => toast.error(errorMessage(error)),
  })

  const updateProject = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) =>
      api.patch(`/projects/${id}`, { status }),
    onSuccess: () => {
      toast.success("Project status updated")
      invalidate()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  function handleCreate(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    if (startDate && targetDate && startDate > targetDate) {
      toast.error("The target date must be after the start date.")
      return
    }
    createProject.mutate()
  }

  const allProjects = projects.data?.data ?? []
  const filteredProjects = useMemo(() => allProjects.filter((project) => {
    const matchesStatus = statusFilter === "all" || project.status === statusFilter
    const matchesSearch = !search.trim() || `${project.title} ${project.description ?? ""}`.toLowerCase().includes(search.toLowerCase())
    return matchesStatus && matchesSearch
  }), [allProjects, statusFilter, search])

  const today = new Date().toISOString().slice(0, 10)
  const summary = useMemo(() => {
    const active = allProjects.filter((project) => project.status === "active")
    const completed = allProjects.filter((project) => project.status === "completed")
    const overdue = allProjects.filter((project) => project.status !== "completed" && project.status !== "cancelled" && project.target_date && project.target_date < today)
    const dueSoon = allProjects.filter((project) => {
      if (!project.target_date || project.status === "completed" || project.status === "cancelled") return false
      const days = Math.ceil((new Date(`${project.target_date}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) / 86400000)
      return days >= 0 && days <= 14
    })
    const totalTasks = allProjects.reduce((sum, project) => sum + project.task_count, 0)
    const doneTasks = allProjects.reduce((sum, project) => sum + project.tasks_done, 0)
    return { active: active.length, completed: completed.length, overdue: overdue.length, dueSoon: dueSoon.length, totalTasks, doneTasks, progress: totalTasks ? Math.round(doneTasks / totalTasks * 100) : 0 }
  }, [allProjects, today])

  const statusData = useMemo(() => ["active", "planned", "paused", "completed", "cancelled"].map((status) => ({
    name: STATUS_LABELS[status], value: allProjects.filter((project) => project.status === status).length,
  })).filter((item) => item.value > 0), [allProjects])

  const progressData = filteredProjects.slice(0, 8).map((project) => ({
    name: project.title.length > 18 ? `${project.title.slice(0, 17)}…` : project.title,
    progress: project.task_count ? Math.round(project.tasks_done / project.task_count * 100) : 0,
  }))

  return (
    <div className="space-y-4 sm:space-y-4">
      <PageHeader title="Projects" description="Turn bigger ambitions into manageable work. Track delivery, deadlines and the goals each project supports." />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5 sm:gap-3">
        <StatCard label="Active projects" value={String(summary.active)} hint="Currently in progress" />
        <StatCard label="Completed" value={String(summary.completed)} hint="Projects finished" />
        <StatCard label="Tasks completed" value={`${summary.doneTasks}/${summary.totalTasks}`} hint={`${summary.progress}% overall task progress`} progress={summary.progress} />
        <StatCard label="Due in 14 days" value={String(summary.dueSoon)} hint="Upcoming project deadlines" />
        <StatCard label="Overdue" value={String(summary.overdue)} hint="Past target date" />
      </div>

      <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(240px,.8fr)]">
        <SectionCard title="Project delivery" description="Task completion across your current project portfolio.">
          {projects.isLoading ? <Loading rows={3} /> : progressData.length ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={progressData} margin={{ top: 8, right: 8, left: -18, bottom: 42 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" angle={-25} textAnchor="end" interval={0} height={62} tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tickFormatter={(value) => `${value}%`} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value) => [`${value}%`, "Tasks completed"]} />
                  <Bar dataKey="progress" name="Progress" fill="hsl(var(--primary))" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState title="No project activity yet" description="Create a project and add tasks to start tracking delivery." />}
        </SectionCard>
        <SectionCard title="Portfolio status" description="How your projects are distributed.">
          {statusData.length ? (
            <>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart><Pie data={statusData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={70} paddingAngle={3}>{statusData.map((item, index) => <Cell key={item.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}</Pie><Tooltip /></PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {statusData.map((item, index) => <div key={item.name} className="flex items-center justify-between text-sm"><span className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }} />{item.name}</span><span className="font-semibold tabular-nums">{item.value}</span></div>)}
              </div>
            </>
          ) : <EmptyState title="Nothing to summarise" description="Your project status breakdown will appear here." />}
        </SectionCard>
      </div>

      <SectionCard title="Your projects" description="Search, filter and open a project to manage its tasks and delivery.">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search projects…" /></div>
          <Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger className="w-full sm:w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="planned">Planned</SelectItem><SelectItem value="paused">Paused</SelectItem><SelectItem value="completed">Completed</SelectItem><SelectItem value="cancelled">Cancelled</SelectItem></SelectContent></Select>
          <Button className="sm:shrink-0" onClick={() => setShowCreate((value) => !value)}><Plus className="mr-2 size-4" />{showCreate ? "Close" : "New project"}</Button>
        </div>

        {showCreate ? (
          <form className="mt-4 grid gap-3 rounded-xl border bg-muted/20 p-3 sm:grid-cols-2 sm:p-4" onSubmit={handleCreate}>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="project-title">Project name</Label><Input id="project-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Build my personal website" required /></div>
            <div className="space-y-1.5"><Label htmlFor="project-start">Start date</Label><Input id="project-start" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="project-target">Target date</Label><Input id="project-target" type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} /></div>
            <div className="space-y-1.5"><Label>Initial status</Label><Select value={projectStatus} onValueChange={setProjectStatus}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="planned">Planned</SelectItem><SelectItem value="active">Active</SelectItem></SelectContent></Select></div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="project-description">What does success look like?</Label><Textarea id="project-description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the outcome and why this project matters." rows={3} /></div>
            <div className="space-y-2 sm:col-span-2"><Label>Related goals (optional)</Label>{goals.data?.data.filter((goal) => goal.status !== "cancelled").length ? <div className="grid gap-2 sm:grid-cols-2">{goals.data.data.filter((goal) => goal.status !== "cancelled").map((goal) => <label key={goal.id} className="flex min-w-0 items-start gap-2 rounded-lg border p-2 text-sm"><input type="checkbox" className="mt-1" checked={goalIds.includes(goal.id)} onChange={(event) => setGoalIds((current) => event.target.checked ? [...current, goal.id] : current.filter((id) => id !== goal.id))} /><span className="min-w-0"><span className="block truncate font-medium">{goal.title}</span><span className="text-xs text-muted-foreground">{goal.status}</span></span></label>)}</div> : <p className="text-xs text-muted-foreground">Create goals first to link them to this project.</p>}</div>
            <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button><Button type="submit" disabled={createProject.isPending || !title.trim()}>Create project</Button></div>
          </form>
        ) : null}

        {projects.isLoading ? <div className="mt-4"><Loading rows={3} /></div> : null}
        {projects.error ? <div className="mt-4"><ErrorState message={errorMessage(projects.error)} /></div> : null}
        {!projects.isLoading && !projects.error && filteredProjects.length === 0 ? <div className="mt-4"><EmptyState title={allProjects.length ? "No matching projects" : "No projects yet"} description={allProjects.length ? "Try another search or status filter." : "Projects are for work that spans weeks or months. Create one to get started."} /></div> : null}

        <div className="mt-3 space-y-3">
          {filteredProjects.map((project) => {
            const isOpen = expanded === project.id
            const percent = project.task_count ? Math.round(project.tasks_done / project.task_count * 100) : 0
            const isOverdue = Boolean(project.target_date && project.target_date < today && !["completed", "cancelled"].includes(project.status))
            return (
              <div key={project.id} className="overflow-hidden rounded-xl border">
                <div className="flex items-start gap-2 p-3 sm:items-center sm:p-4">
                  <button type="button" className="flex min-w-0 flex-1 items-start gap-3 text-left" onClick={() => setExpanded(isOpen ? null : project.id)}>
                    {isOpen ? <ChevronDown className="mt-1 size-4 shrink-0" /> : <ChevronRight className="mt-1 size-4 shrink-0" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{project.title}</p><StatusBadge status={project.status} />{isOverdue ? <span className="inline-flex items-center gap-1 text-xs font-medium text-destructive"><CircleAlert className="size-3" />Overdue</span> : null}</div>
                      {project.description ? <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{project.description}</p> : null}
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><ListChecks className="size-3" />{project.tasks_done}/{project.task_count} tasks</span><span className="inline-flex items-center gap-1"><CalendarClock className="size-3" />{project.target_date ? formatDate(project.target_date) : "No deadline"}</span><span className="inline-flex items-center gap-1"><Target className="size-3" />{project.goal_ids.length} linked goals</span></div>
                      <div className="mt-2 flex items-center gap-2"><Progress value={percent} className="h-1.5 flex-1" /><span className="w-9 text-right text-xs font-semibold tabular-nums">{percent}%</span></div>
                    </div>
                  </button>
                  <Select value={project.status} onValueChange={(status) => updateProject.mutate({ id: project.id, status })}><SelectTrigger className="h-8 w-[118px] shrink-0 text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="planned">Planned</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="paused">Paused</SelectItem><SelectItem value="completed">Completed</SelectItem><SelectItem value="cancelled">Cancelled</SelectItem></SelectContent></Select>
                </div>

                {isOpen ? (
                  <div className="space-y-4 border-t bg-muted/10 p-3 sm:p-4">
                    {detail.isLoading ? <Loading rows={2} /> : null}
                    {detail.error ? <ErrorState message={errorMessage(detail.error)} /> : null}
                    {detail.data ? (
                      <>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          <div className="rounded-lg bg-background p-3"><p className="text-xs text-muted-foreground">Tasks</p><p className="mt-1 text-xl font-semibold tabular-nums">{detail.data.tasks.length}</p></div>
                          <div className="rounded-lg bg-background p-3"><p className="text-xs text-muted-foreground">Completed</p><p className="mt-1 text-xl font-semibold tabular-nums">{detail.data.tasks.filter((task) => task.status === "done").length}</p></div>
                          <div className="rounded-lg bg-background p-3"><p className="text-xs text-muted-foreground">In progress</p><p className="mt-1 text-xl font-semibold tabular-nums">{detail.data.tasks.filter((task) => task.status === "in_progress").length}</p></div>
                          <div className="rounded-lg bg-background p-3"><p className="text-xs text-muted-foreground">Open tasks</p><p className="mt-1 text-xl font-semibold tabular-nums">{detail.data.tasks.filter((task) => ["todo", "in_progress"].includes(task.status)).length}</p></div>
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Task board</h3><span className="text-xs text-muted-foreground">{detail.data.tasks.length} total</span></div>
                          {detail.data.tasks.length === 0 ? <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">No tasks yet. Break the project into small, finishable actions.</p> : detail.data.tasks.map((task) => {
                            const overdueTask = Boolean(task.due_date && task.due_date < today && !["done", "cancelled"].includes(task.status))
                            return <div key={task.id} className="flex flex-col gap-2 rounded-lg border bg-background p-3 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className={task.status === "done" ? "text-sm text-muted-foreground line-through" : "text-sm font-medium"}>{task.title}</p><p className={overdueTask ? "mt-1 text-xs text-destructive" : "mt-1 text-xs text-muted-foreground"}>{task.due_date ? `Due ${formatDate(task.due_date)}${overdueTask ? " · overdue" : ""}` : "No due date"}</p></div><Select value={task.status} onValueChange={(status) => updateTask.mutate({ id: task.id, status })}><SelectTrigger className="h-9 w-full sm:w-36"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="todo">To do</SelectItem><SelectItem value="in_progress">In progress</SelectItem><SelectItem value="done">Done</SelectItem><SelectItem value="cancelled">Cancelled</SelectItem></SelectContent></Select></div>
                          })}
                        </div>
                        <form className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_170px_auto]" onSubmit={(event) => { event.preventDefault(); if (taskTitle.trim()) addTask.mutate(project.id) }}>
                          <Input value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} placeholder="Add a next action…" aria-label="New task title" />
                          <Input type="date" value={taskDueDate} onChange={(event) => setTaskDueDate(event.target.value)} aria-label="Task due date" />
                          <Button type="submit" disabled={!taskTitle.trim() || addTask.isPending}><Plus className="mr-1 size-4" />Add task</Button>
                        </form>
                        {detail.data.goal_ids.length ? <div className="rounded-lg border bg-background p-3"><p className="mb-2 text-sm font-semibold">Linked goals</p><div className="space-y-1">{goals.data?.data.filter((goal) => detail.data?.goal_ids.includes(goal.id)).map((goal) => <p key={goal.id} className="flex items-center gap-2 text-sm"><CheckCircle2 className="size-4 text-primary" />{goal.title}</p>)}</div></div> : null}
                      </>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </SectionCard>
    </div>
  )
}
