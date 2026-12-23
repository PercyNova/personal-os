import { useMemo, useState, type ChangeEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Dumbbell, FileUp, RotateCcw } from "lucide-react"
import { toast } from "sonner"

import { EmptyState, ErrorState, Loading, PageHeader, SectionCard, StatCard } from "@/components/common"
import { Button } from "@/components/ui/button"
import { FitnessDemoDashboard } from "@/features/fitness/fitness-demo-dashboard"
import { parseHevyCsv } from "@/features/fitness/hevy-csv"
import api, { errorMessage } from "@/lib/api"
import type { HevyImportResult, HevyImportSession, Page, WorkoutSession } from "@/types/api"

export function FitnessPage() {
  const queryClient = useQueryClient()
  const [previewMode, setPreviewMode] = useState(false)
  const [fileName, setFileName] = useState("")
  const [preview, setPreview] = useState<HevyImportSession[] | null>(null)
  const [setCount, setSetCount] = useState(0)

  const sessions = useQuery({
    queryKey: ["fitness-sessions"],
    queryFn: async () => (await api.get<Page<WorkoutSession>>("/fitness/sessions", { params: { limit: 100 } })).data,
    enabled: !previewMode,
  })

  const importWorkouts = useMutation({
    mutationFn: async (items: HevyImportSession[]) =>
      (await api.post<HevyImportResult>("/fitness/sessions/import/hevy", { sessions: items })).data,
    onSuccess: (result) => {
      toast.success(`Imported ${result.imported_count} workouts; ${result.duplicate_count} duplicates skipped.`)
      setPreview(null)
      setFileName("")
      setSetCount(0)
      queryClient.invalidateQueries({ queryKey: ["fitness-sessions"] })
      queryClient.invalidateQueries({ queryKey: ["health-overview"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const totalWorkouts = sessions.data?.count ?? 0
  const totalVolume = useMemo(
    () => (sessions.data?.data ?? []).reduce((sum, item) => sum + item.total_volume_kg, 0),
    [sessions.data],
  )
  const lastWorkout = sessions.data?.data[0]

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const parsed = parseHevyCsv(await file.text())
      setFileName(file.name)
      setPreview(parsed.sessions)
      setSetCount(parsed.setCount)
      toast.success(`Ready to review ${parsed.sessions.length} workouts.`)
    } catch (error) {
      setPreview(null)
      toast.error(error instanceof Error ? error.message : "Could not read this CSV.")
    }
    event.target.value = ""
  }

  return (
    <>
      <PageHeader
        title="Fitness"
        description="Hevy is your workout log. Import its CSV export here to keep your Personal OS training history and trends up to date."
        actions={
          <Button type="button" variant={previewMode ? "default" : "outline"} onClick={() => setPreviewMode((value) => !value)}>
            {previewMode ? "Return to my data" : "Preview 12 weeks"}
          </Button>
        }
      />
      {previewMode ? <FitnessDemoDashboard /> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard label="Workouts imported" value={totalWorkouts} hint="Your saved Hevy workout sessions" />
            <StatCard label="Training volume" value={`${Math.round(totalVolume).toLocaleString()} kg`} hint="Reps × load, from available weighted sets" />
            <StatCard label="Last workout" value={lastWorkout ? new Date(lastWorkout.performed_at).toLocaleDateString() : "—"} hint={lastWorkout?.title ?? "No workouts imported yet"} />
          </div>

          <SectionCard title="Import from Hevy" description="Export your workouts from Hevy, then upload the CSV here. You can repeat this whenever you want to refresh your Personal OS history.">
            <div className="space-y-3">
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                <li>In Hevy, open Profile → Settings → Export & Import Data.</li>
                <li>Choose Export Data → Export Workouts.</li>
                <li>Upload the downloaded CSV below.</li>
              </ol>
              <div className="rounded-xl border border-dashed p-4">
                <label htmlFor="hevy-csv" className="mb-2 block text-sm font-medium">Hevy workout CSV</label>
                <input
                  id="hevy-csv"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  className="block w-full cursor-pointer text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-2 file:text-primary-foreground"
                />
                <p className="mt-2 text-xs text-muted-foreground">The CSV is parsed in your browser. Review the grouped workouts before importing them.</p>
              </div>
            </div>
          </SectionCard>

          {preview ? (
            <SectionCard
              title="Review import"
              description={`${fileName} · ${preview.length} workouts · ${setCount} sets`}
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">Warm-up sets, RPE, bodyweight reps, distance, duration and exercise notes are retained.</p>
                <Button type="button" variant="ghost" size="sm" onClick={() => { setPreview(null); setFileName(""); setSetCount(0) }}>
                  <RotateCcw className="mr-2 size-4" />Clear preview
                </Button>
              </div>
              <div className="mb-4 space-y-2">
                {preview.slice(0, 8).map((item) => (
                  <div key={item.external_id} className="rounded-lg border p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium">{item.title}</p>
                        <p className="text-xs text-muted-foreground">{new Date(item.performed_at).toLocaleString()} · {item.sets.length} sets{item.duration_minutes ? ` · ${item.duration_minutes} min` : ""}</p>
                      </div>
                      <p className="text-xs text-muted-foreground">{Array.from(new Set(item.sets.map((set) => set.exercise_name))).join(" · ")}</p>
                    </div>
                  </div>
                ))}
                {preview.length > 8 ? <p className="text-xs text-muted-foreground">And {preview.length - 8} more workouts…</p> : null}
              </div>
              <Button type="button" onClick={() => importWorkouts.mutate(preview)} disabled={importWorkouts.isPending}>
                <FileUp className="mr-2 size-4" />
                {importWorkouts.isPending ? "Importing…" : `Import ${preview.length} workouts`}
              </Button>
            </SectionCard>
          ) : null}

          <SectionCard title="Recent workouts" description="Imported sessions from your Hevy history.">
            {sessions.isLoading ? <Loading rows={2} /> : null}
            {sessions.error ? <ErrorState message={errorMessage(sessions.error)} retry={() => sessions.refetch()} /> : null}
            {sessions.data?.data.length === 0 ? (
              <EmptyState title="No workouts imported yet" description="Upload your Hevy workout CSV to populate your training history." />
            ) : (
              <div className="space-y-3">
                {sessions.data?.data.map((item) => (
                  <div key={item.id} className="rounded-xl border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{item.title}</p>
                        <p className="text-xs text-muted-foreground">{new Date(item.performed_at).toLocaleString()} · {item.sets.length} sets{item.duration_minutes ? ` · ${item.duration_minutes} min` : ""} · {item.source === "hevy" ? "Hevy" : "Manual"}</p>
                      </div>
                      <p className="text-sm font-semibold tabular-nums">{Math.round(item.total_volume_kg).toLocaleString()} kg volume</p>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">{Array.from(new Set(item.sets.map((set) => set.exercise_name))).join(" · ")}</p>
                    {item.notes ? <p className="mt-2 text-sm">{item.notes}</p> : null}
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </>
      )}
    </>
  )
}
