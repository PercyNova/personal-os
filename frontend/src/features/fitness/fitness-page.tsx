import { useMemo, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Dumbbell, Plus, Search } from "lucide-react"
import { FitnessDemoDashboard } from "@/features/fitness/fitness-demo-dashboard"
import { toast } from "sonner"

import { EmptyState, ErrorState, Loading, PageHeader, SectionCard, StatCard } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import api, { errorMessage } from "@/lib/api"
import type { Exercise, Page, WorkoutSession } from "@/types/api"

type SetDraft = { reps: string; weight: string; rpe: string }

export function FitnessPage() {
  const queryClient = useQueryClient()
  const [previewMode, setPreviewMode] = useState(false)
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("all")
  const [title, setTitle] = useState("Gym session")
  const [duration, setDuration] = useState("")
  const [notes, setNotes] = useState("")
  const [selected, setSelected] = useState<string[]>([])
  const [drafts, setDrafts] = useState<Record<string, SetDraft[]>>({})

  const exercises = useQuery({
    queryKey: ["fitness-exercises", search, category],
    queryFn: async () => (await api.get<Exercise[]>("/fitness/exercises", { params: { search: search || undefined, category: category === "all" ? undefined : category } })).data,
  })
  const sessions = useQuery({
    queryKey: ["fitness-sessions"],
    queryFn: async () => (await api.get<Page<WorkoutSession>>("/fitness/sessions")).data,
  })

  const saveSession = useMutation({
    mutationFn: async () => {
      const sets = selected.flatMap((slug) => {
        const exercise = exercises.data?.find((item) => item.slug === slug)
        return (drafts[slug] ?? []).map((item, index) => ({
          exercise_slug: slug,
          exercise_name: exercise?.name ?? slug,
          set_number: index + 1,
          reps: Number(item.reps),
          weight_kg: Number(item.weight || 0),
          rpe: item.rpe ? Number(item.rpe) : null,
        }))
      })
      return api.post<WorkoutSession>("/fitness/sessions", {
        title: title.trim(),
        performed_at: new Date().toISOString(),
        duration_minutes: duration ? Number(duration) : null,
        notes: notes.trim() || null,
        sets,
      })
    },
    onSuccess: () => {
      toast.success("Workout saved")
      setSelected([])
      setDrafts({})
      setDuration("")
      setNotes("")
      queryClient.invalidateQueries({ queryKey: ["fitness-sessions"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const totalWorkouts = sessions.data?.count ?? 0
  const totalVolume = useMemo(() => (sessions.data?.data ?? []).reduce((sum, item) => sum + item.total_volume_kg, 0), [sessions.data])
  const lastWorkout = sessions.data?.data[0]

  function addExercise(slug: string) {
    setSelected((current) => current.includes(slug) ? current : [...current, slug])
    setDrafts((current) => current[slug] ? current : { ...current, [slug]: [{ reps: "10", weight: "0", rpe: "7" }] })
  }

  function addSet(slug: string) {
    setDrafts((current) => ({ ...current, [slug]: [...(current[slug] ?? []), { reps: "10", weight: current[slug]?.at(-1)?.weight ?? "0", rpe: "7" }] }))
  }

  function updateSet(slug: string, index: number, field: keyof SetDraft, value: string) {
    setDrafts((current) => ({ ...current, [slug]: (current[slug] ?? []).map((set, i) => i === index ? { ...set, [field]: value } : set) }))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const invalid = selected.some((slug) => (drafts[slug] ?? []).some((set) => Number(set.reps) < 1 || Number(set.weight) < 0))
    if (!title.trim() || selected.length === 0 || invalid) {
      toast.error("Give the session a name, add an exercise and enter valid set details.")
      return
    }
    saveSession.mutate()
  }

  return (
    <>
      <PageHeader title="Fitness" description="A practical training space for planning sessions, finding exercise alternatives and recording your work. Start with manageable effort; consistency comes before chasing failure." actions={<Button type="button" variant={previewMode ? "default" : "outline"} onClick={() => setPreviewMode((value) => !value)}>{previewMode ? "Return to my data" : "Preview 12 weeks"}</Button>} />
      {previewMode ? <FitnessDemoDashboard /> : <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Workouts logged" value={totalWorkouts} hint="Your saved training sessions" />
        <StatCard label="Logged volume" value={`${Math.round(totalVolume).toLocaleString()} kg`} hint="Sets × reps × load, recent sessions" />
        <StatCard label="Last session" value={lastWorkout ? new Date(lastWorkout.performed_at).toLocaleDateString() : "—"} hint={lastWorkout?.title ?? "No workout logged yet"} />
        <StatCard label="Training approach" value="Steady" hint="Leave roughly 2–3 reps in reserve on most working sets" />
      </div>

      <SectionCard title="Exercise library" description="Search the starter catalogue. Each exercise includes practical alternatives for when equipment is occupied or unavailable.">
        <div className="mb-4 flex flex-wrap gap-2">
          <div className="relative min-w-48 flex-1"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" placeholder="Search exercise or muscle group" /></div>
          <Select value={category} onValueChange={setCategory}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All types</SelectItem><SelectItem value="strength">Strength</SelectItem><SelectItem value="core">Core</SelectItem><SelectItem value="cardio">Cardio</SelectItem></SelectContent></Select>
        </div>
        {exercises.isLoading ? <Loading rows={3} /> : null}
        {exercises.error ? <ErrorState message={errorMessage(exercises.error)} retry={() => exercises.refetch()} /> : null}
        <div className="grid gap-3 md:grid-cols-2">
          {exercises.data?.map((exercise) => (
            <div key={exercise.slug} className="rounded-xl border border-border/80 p-4">
              <div className="flex items-start justify-between gap-3">
                <div><p className="font-medium">{exercise.name}</p><p className="text-xs text-muted-foreground">{exercise.muscle_group} · {exercise.equipment} · {exercise.difficulty}</p></div>
                <Button size="sm" variant={selected.includes(exercise.slug) ? "secondary" : "outline"} onClick={() => addExercise(exercise.slug)} disabled={selected.includes(exercise.slug)}><Plus className="mr-1 size-3.5" />{selected.includes(exercise.slug) ? "Added" : "Add"}</Button>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Alternatives: {exercise.alternatives.join(" · ")}</p>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Log a workout" description="Record the exercises, sets, reps, load and effort. You can add multiple sets per exercise.">
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="workout-title">Session name</Label><Input id="workout-title" value={title} onChange={(event) => setTitle(event.target.value)} required /></div>
            <div className="space-y-1.5"><Label htmlFor="workout-duration">Duration (minutes)</Label><Input id="workout-duration" type="number" min="1" max="600" value={duration} onChange={(event) => setDuration(event.target.value)} placeholder="Optional" /></div>
          </div>
          {selected.length === 0 ? <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Add exercises from the library above to start building this session.</p> : null}
          {selected.map((slug) => {
            const exercise = exercises.data?.find((item) => item.slug === slug)
            return <div key={slug} className="space-y-3 rounded-xl border p-4">
              <div className="flex items-center justify-between gap-2"><div><p className="font-medium">{exercise?.name ?? slug}</p><p className="text-xs text-muted-foreground">{exercise?.muscle_group}</p></div><Button type="button" size="sm" variant="ghost" onClick={() => setSelected((items) => items.filter((item) => item !== slug))}>Remove</Button></div>
              {(drafts[slug] ?? []).map((set, index) => <div key={index} className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                <div className="space-y-1"><Label className="text-xs">Set {index + 1} · reps</Label><Input type="number" min="1" value={set.reps} onChange={(event) => updateSet(slug, index, "reps", event.target.value)} /></div>
                <div className="space-y-1"><Label className="text-xs">Weight (kg)</Label><Input type="number" min="0" step="0.5" value={set.weight} onChange={(event) => updateSet(slug, index, "weight", event.target.value)} /></div>
                <div className="space-y-1"><Label className="text-xs">RPE (1–10)</Label><Input type="number" min="1" max="10" step="0.5" value={set.rpe} onChange={(event) => updateSet(slug, index, "rpe", event.target.value)} /></div>
                <div className="flex items-end"><Button type="button" size="sm" variant="outline" onClick={() => setDrafts((current) => ({ ...current, [slug]: (current[slug] ?? []).filter((_, i) => i !== index) }))} disabled={(drafts[slug]?.length ?? 0) <= 1}>Remove set</Button></div>
              </div>)}
              <Button type="button" size="sm" variant="outline" onClick={() => addSet(slug)}>Add set</Button>
            </div>
          })}
          <div className="space-y-1.5"><Label htmlFor="workout-notes">Session notes</Label><Textarea id="workout-notes" rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="How did the session feel? Any adjustments for next time?" /></div>
          <Button type="submit" disabled={saveSession.isPending || selected.length === 0}><Dumbbell className="mr-2 size-4" />Save workout</Button>
        </form>
      </SectionCard>

      <SectionCard title="Recent sessions" description="Your saved workout history.">
        {sessions.isLoading ? <Loading rows={2} /> : null}
        {sessions.error ? <ErrorState message={errorMessage(sessions.error)} retry={() => sessions.refetch()} /> : null}
        {sessions.data?.data.length === 0 ? <EmptyState title="No sessions yet" description="Your completed workouts will appear here once you save your first session." /> : <div className="space-y-3">{sessions.data?.data.map((item) => <div key={item.id} className="rounded-xl border p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-medium">{item.title}</p><p className="text-xs text-muted-foreground">{new Date(item.performed_at).toLocaleString()} · {item.sets.length} sets{item.duration_minutes ? ` · ${item.duration_minutes} min` : ""}</p></div><p className="text-sm font-semibold tabular-nums">{Math.round(item.total_volume_kg).toLocaleString()} kg volume</p></div><p className="mt-2 text-sm text-muted-foreground">{Array.from(new Set(item.sets.map((set) => set.exercise_name))).join(" · ")}</p>{item.notes ? <p className="mt-2 text-sm">{item.notes}</p> : null}</div>)}</div>}
      </SectionCard>
      </>}
    </>
  )
}