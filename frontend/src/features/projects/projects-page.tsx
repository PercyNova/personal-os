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
import { Progress } from "@/components/ui/progress"
import api, { errorMessage } from "@/lib/api"
import { formatDate } from "@/lib/format"
import type { Page, Project, ProjectDetail } from "@/types/api"

export function ProjectsPage() {
  const queryClient = useQueryClient()
  const [expanded, setExpanded] = useState<string | null>(null)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [targetDate, setTargetDate] = useState("")
  const [taskTitle, setTaskTitle] = useState("")

  const projects = useQuery({
    queryKey: ["projects"],
    queryFn: async () => (await api.get<Page<Project>>("/projects")).data,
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
    mutationFn: async () =>
      api.post("/projects", {
        title,
        description: description || null,
        target_date: targetDate || null,
        status: "active",
      }),
    onSuccess: () => {
      toast.success("Project created")
      setTitle("")
      setDescription("")
      setTargetDate("")
      invalidate()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const addTask = useMutation({
    mutationFn: async (projectId: string) =>
      api.post(`/projects/${projectId}/tasks`, { title: taskTitle }),
    onSuccess: () => {
      setTaskTitle("")
      invalidate()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const toggleTask = useMutation({
    mutationFn: async ({ id, done }: { id: string; done: boolean }) =>
      api.patch(`/tasks/${id}`, { status: done ? "todo" : "done" }),
    onSuccess: invalidate,
    onError: (error) => toast.error(errorMessage(error)),
  })

  function handleCreate(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    createProject.mutate()
  }

  return (
    <>
      <PageHeader
        title="Life projects"
        description="Larger ambitions that need coordinated work across goals, habits and time."
      />

      <SectionCard title="Create a project" description="A project contains tasks; goals measure outcomes.">
        <form className="grid gap-3 md:grid-cols-2" onSubmit={handleCreate}>
          <div className="space-y-1.5">
            <Label htmlFor="project-title">Title</Label>
            <Input
              id="project-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Build financial independence"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="project-target">Target date</Label>
            <Input
              id="project-target"
              type="date"
              value={targetDate}
              onChange={(event) => setTargetDate(event.target.value)}
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="project-description">Description</Label>
            <Textarea
              id="project-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
          <div className="md:col-span-2">
            <Button type="submit" disabled={createProject.isPending}>
              Create project
            </Button>
          </div>
        </form>
      </SectionCard>

      {projects.isLoading ? <Loading rows={3} /> : null}
      {projects.error ? <ErrorState message={errorMessage(projects.error)} /> : null}

      {projects.data?.data.length === 0 ? (
        <EmptyState
          title="No projects yet"
          description="Projects are for work that spans weeks or months."
        />
      ) : null}

      <div className="space-y-3">
        {projects.data?.data.map((project) => {
          const isOpen = expanded === project.id
          const percent = project.task_count
            ? (project.tasks_done / project.task_count) * 100
            : 0
          return (
            <div key={project.id} className="rounded-lg border">
              <button
                type="button"
                className="flex w-full items-center gap-3 p-4 text-left"
                onClick={() => setExpanded(isOpen ? null : project.id)}
              >
                {isOpen ? (
                  <ChevronDown className="size-4 shrink-0" />
                ) : (
                  <ChevronRight className="size-4 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{project.title}</p>
                  <p className="text-muted-foreground text-xs">
                    {project.tasks_done}/{project.task_count} tasks · target{" "}
                    {formatDate(project.target_date)}
                  </p>
                  <Progress className="mt-2" value={percent} />
                </div>
                <StatusBadge status={project.status} />
              </button>

              {isOpen ? (
                <div className="space-y-3 border-t p-4">
                  {detail.isLoading ? <Loading rows={2} /> : null}
                  {detail.data?.tasks.length === 0 ? (
                    <p className="text-muted-foreground text-sm">No tasks yet.</p>
                  ) : (
                    <ul className="space-y-2">
                      {detail.data?.tasks.map((task) => (
                        <li
                          key={task.id}
                          className="flex items-center justify-between gap-3 text-sm"
                        >
                          <span
                            className={
                              task.status === "done"
                                ? "text-muted-foreground line-through"
                                : ""
                            }
                          >
                            {task.title}
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              toggleTask.mutate({
                                id: task.id,
                                done: task.status === "done",
                              })
                            }
                          >
                            {task.status === "done" ? "Reopen" : "Done"}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex gap-2">
                    <Input
                      value={taskTitle}
                      onChange={(event) => setTaskTitle(event.target.value)}
                      placeholder="New task"
                    />
                    <Button
                      variant="outline"
                      onClick={() => addTask.mutate(project.id)}
                      disabled={!taskTitle.trim()}
                    >
                      Add task
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </>
  )
}
