import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import {
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  SectionCard,
} from "@/components/common"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import api, { errorMessage } from "@/lib/api"
import { formatDate, humanise, today } from "@/lib/format"
import type { JournalEntry, LifeDimension, Page } from "@/types/api"

const ENTRY_TYPES = [
  "daily_reflection",
  "free_writing",
  "emotional_checkin",
  "achievement",
  "challenge",
  "decision",
  "idea",
  "lesson",
]

export function JournalPage() {
  const queryClient = useQueryClient()
  const [entryDate, setEntryDate] = useState(today())
  const [entryType, setEntryType] = useState("daily_reflection")
  const [title, setTitle] = useState("")
  const [content, setContent] = useState("")
  const [mood, setMood] = useState("")
  const [aiAllowed, setAiAllowed] = useState(false)
  const [dimensionIds, setDimensionIds] = useState<string[]>([])

  const entries = useQuery({
    queryKey: ["journal"],
    queryFn: async () => (await api.get<Page<JournalEntry>>("/journal")).data,
  })
  const dimensions = useQuery({
    queryKey: ["dimensions"],
    queryFn: async () => (await api.get<LifeDimension[]>("/dimensions")).data,
  })

  const createEntry = useMutation({
    mutationFn: async () =>
      api.post("/journal", {
        entry_date: entryDate,
        entry_type: entryType,
        title: title || null,
        content,
        mood: mood ? Number(mood) : null,
        ai_processing_allowed: aiAllowed,
        dimension_ids: dimensionIds,
      }),
    onSuccess: () => {
      toast.success("Journal entry saved")
      setTitle("")
      setContent("")
      setMood("")
      setDimensionIds([])
      queryClient.invalidateQueries({ queryKey: ["journal"] })
      queryClient.invalidateQueries({ queryKey: ["dashboard"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const deleteEntry = useMutation({
    mutationFn: async (id: string) => api.delete(`/journal/${id}`),
    onSuccess: () => {
      toast.success("Entry deleted")
      queryClient.invalidateQueries({ queryKey: ["journal"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!content.trim()) return
    createEntry.mutate()
  }

  return (
    <>
      <PageHeader
        title="Journal"
        description="An honest record. Entries are private by default and are only sent to a model when you allow it explicitly."
      />

      <SectionCard title="New entry" description="Write what happened, not what should have happened.">
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="entry-date">Date</Label>
              <Input
                id="entry-date"
                type="date"
                value={entryDate}
                onChange={(event) => setEntryDate(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={entryType} onValueChange={setEntryType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ENTRY_TYPES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {humanise(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mood">Mood (1-5)</Label>
              <Input
                id="mood"
                type="number"
                min={1}
                max={5}
                value={mood}
                onChange={(event) => setMood(event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="entry-title">Title (optional)</Label>
            <Input
              id="entry-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="entry-content">Entry</Label>
            <Textarea
              id="entry-content"
              rows={6}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="What happened today? Where did your behaviour contradict your intentions?"
            />
          </div>

          <div className="space-y-2">
            <Label>Related dimensions</Label>
            <div className="flex flex-wrap gap-2">
              {dimensions.data?.map((dimension) => (
                <Button
                  key={dimension.id}
                  type="button"
                  size="sm"
                  variant={
                    dimensionIds.includes(dimension.id) ? "default" : "outline"
                  }
                  onClick={() =>
                    setDimensionIds(
                      dimensionIds.includes(dimension.id)
                        ? dimensionIds.filter((value) => value !== dimension.id)
                        : [...dimensionIds, dimension.id],
                    )
                  }
                >
                  {dimension.code}
                </Button>
              ))}
            </div>
          </div>

          <label className="flex items-start gap-3 text-sm">
            <Checkbox
              checked={aiAllowed}
              onCheckedChange={(value) => setAiAllowed(Boolean(value))}
            />
            <span>
              Allow this entry to be used as AI coaching context. Requires AI to be
              enabled in settings as well.
            </span>
          </label>

          <Button type="submit" disabled={createEntry.isPending}>
            Save entry
          </Button>
        </form>
      </SectionCard>

      {entries.isLoading ? <Loading rows={4} /> : null}
      {entries.error ? <ErrorState message={errorMessage(entries.error)} /> : null}

      {entries.data?.data.length === 0 ? (
        <EmptyState
          title="No entries yet"
          description="Two honest sentences are worth more than a perfect template left blank."
        />
      ) : null}

      <div className="space-y-3">
        {entries.data?.data.map((entry) => (
          <article key={entry.id} className="rounded-lg border p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-medium">
                  {entry.title ?? humanise(entry.entry_type)}
                </p>
                <p className="text-muted-foreground text-xs">
                  {formatDate(entry.entry_date)} · {humanise(entry.entry_type)}
                  {entry.mood ? ` · mood ${entry.mood}/5` : ""}
                  {entry.ai_processing_allowed ? " · AI context allowed" : ""}
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => deleteEntry.mutate(entry.id)}
              >
                Delete
              </Button>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm">{entry.content}</p>
          </article>
        ))}
      </div>
    </>
  )
}
