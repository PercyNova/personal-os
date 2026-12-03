import { useEffect, useState, type FormEvent } from "react"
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
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import api, { errorMessage } from "@/lib/api"
import { humanise } from "@/lib/format"
import type { IdentityAttribute, Page, PersonalValue, Profile } from "@/types/api"

const CATEGORIES = [
  "strength",
  "weakness",
  "skill",
  "interest",
  "ambition",
  "boundary",
  "limiting_behaviour",
  "emerging",
]

export function IdentityPage() {
  const queryClient = useQueryClient()
  const [currentStatement, setCurrentStatement] = useState("")
  const [desiredStatement, setDesiredStatement] = useState("")
  const [category, setCategory] = useState("strength")
  const [statement, setStatement] = useState("")
  const [evidence, setEvidence] = useState("")
  const [valueName, setValueName] = useState("")
  const [valuePriority, setValuePriority] = useState("3")

  const profile = useQuery({
    queryKey: ["profile"],
    queryFn: async () => (await api.get<Profile>("/profile")).data,
  })
  const attributes = useQuery({
    queryKey: ["identity", "attributes"],
    queryFn: async () =>
      (await api.get<Page<IdentityAttribute>>("/identity/attributes")).data,
  })
  const values = useQuery({
    queryKey: ["identity", "values"],
    queryFn: async () =>
      (await api.get<Page<PersonalValue>>("/identity/values")).data,
  })

  useEffect(() => {
    if (profile.data) {
      setCurrentStatement(profile.data.current_identity_statement ?? "")
      setDesiredStatement(profile.data.desired_identity_statement ?? "")
    }
  }, [profile.data])

  const saveStatements = useMutation({
    mutationFn: async () =>
      (
        await api.patch<Profile>("/profile", {
          current_identity_statement: currentStatement,
          desired_identity_statement: desiredStatement,
        })
      ).data,
    onSuccess: () => {
      toast.success("Identity statements saved")
      queryClient.invalidateQueries({ queryKey: ["profile"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const addAttribute = useMutation({
    mutationFn: async () =>
      (
        await api.post<IdentityAttribute>("/identity/attributes", {
          category,
          statement,
          evidence: evidence || null,
        })
      ).data,
    onSuccess: () => {
      toast.success("Attribute added")
      setStatement("")
      setEvidence("")
      queryClient.invalidateQueries({ queryKey: ["identity", "attributes"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const verifyAttribute = useMutation({
    mutationFn: async ({
      id,
      decision,
    }: {
      id: string
      decision: "confirmed" | "rejected"
    }) =>
      api.post<IdentityAttribute>(
        `/identity/attributes/${id}/verify?decision=${decision}`,
      ),
    onSuccess: () => {
      toast.success("Attribute review saved")
      queryClient.invalidateQueries({ queryKey: ["identity", "attributes"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const archiveAttribute = useMutation({
    mutationFn: async (id: string) => api.delete(`/identity/attributes/${id}`),
    onSuccess: () => {
      toast.success("Attribute archived")
      queryClient.invalidateQueries({ queryKey: ["identity", "attributes"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const addValue = useMutation({
    mutationFn: async () =>
      (
        await api.post<PersonalValue>("/identity/values", {
          name: valueName,
          priority: Number(valuePriority),
        })
      ).data,
    onSuccess: () => {
      toast.success("Value added")
      setValueName("")
      queryClient.invalidateQueries({ queryKey: ["identity", "values"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  function handleStatements(event: FormEvent) {
    event.preventDefault()
    saveStatements.mutate()
  }

  function handleAttribute(event: FormEvent) {
    event.preventDefault()
    if (!statement.trim()) return
    addAttribute.mutate()
  }

  function handleValue(event: FormEvent) {
    event.preventDefault()
    if (!valueName.trim()) return
    addValue.mutate()
  }

  return (
    <>
      <PageHeader
        title="Identity Centre"
        description="Who you are now, who you are becoming, and the evidence behind both. Nothing here is treated as fact until you confirm it."
      />

      {profile.isLoading ? <Loading rows={2} /> : null}
      {profile.error ? <ErrorState message={errorMessage(profile.error)} /> : null}

      <SectionCard
        title="Identity statements"
        description="Write in the present tense. Vague statements produce vague goals."
      >
        <form className="space-y-4" onSubmit={handleStatements}>
          <div className="space-y-1.5">
            <Label htmlFor="current">Current identity</Label>
            <Textarea
              id="current"
              value={currentStatement}
              onChange={(event) => setCurrentStatement(event.target.value)}
              placeholder="I start ambitious plans and abandon them when the work stops being novel."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="desired">Desired identity</Label>
            <Textarea
              id="desired"
              value={desiredStatement}
              onChange={(event) => setDesiredStatement(event.target.value)}
              placeholder="I finish the commitments I choose, even when the work is unglamorous."
            />
          </div>
          <Button type="submit" disabled={saveStatements.isPending}>
            {saveStatements.isPending ? "Saving…" : "Save statements"}
          </Button>
        </form>
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title="Attributes"
          description="Strengths, weaknesses, skills, boundaries and limiting behaviours."
        >
          <form className="mb-4 space-y-3" onSubmit={handleAttribute}>
            <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger aria-label="Attribute category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {humanise(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                value={statement}
                onChange={(event) => setStatement(event.target.value)}
                placeholder="I avoid ambiguous work until the deadline forces it."
                aria-label="Attribute statement"
              />
            </div>
            <Input
              value={evidence}
              onChange={(event) => setEvidence(event.target.value)}
              placeholder="Evidence (optional)"
              aria-label="Evidence"
            />
            <Button type="submit" variant="outline" disabled={addAttribute.isPending}>
              Add attribute
            </Button>
          </form>

          {attributes.isLoading ? <Loading rows={2} /> : null}
          {attributes.data?.data.length === 0 ? (
            <EmptyState
              title="No attributes yet"
              description="Start with one strength and one limiting behaviour you can defend with evidence."
            />
          ) : (
            <ul className="divide-y">
              {attributes.data?.data.map((attribute) => (
                <li key={attribute.id} className="flex items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <StatusBadge status={attribute.category} />
                      <StatusBadge status={attribute.verification_status} />
                      <span className="text-muted-foreground text-xs">
                        {attribute.source === "ai"
                          ? "AI suggestion"
                          : "Your statement"}
                      </span>
                    </div>
                    <p className="text-sm">{attribute.statement}</p>
                    {attribute.evidence ? (
                      <p className="text-muted-foreground mt-1 text-xs">
                        Evidence: {attribute.evidence}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1">
                    {attribute.verification_status === "unverified" ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={verifyAttribute.isPending}
                          onClick={() =>
                            verifyAttribute.mutate({
                              id: attribute.id,
                              decision: "confirmed",
                            })
                          }
                        >
                          Confirm
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={verifyAttribute.isPending}
                          onClick={() =>
                            verifyAttribute.mutate({
                              id: attribute.id,
                              decision: "rejected",
                            })
                          }
                        >
                          Reject
                        </Button>
                      </>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => archiveAttribute.mutate(attribute.id)}
                    >
                      Archive
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Values"
          description="Priority 1 is the value you would protect first."
        >
          <form className="mb-4 flex flex-wrap items-end gap-2" onSubmit={handleValue}>
            <div className="min-w-40 flex-1 space-y-1.5">
              <Label htmlFor="value-name">Value</Label>
              <Input
                id="value-name"
                value={valueName}
                onChange={(event) => setValueName(event.target.value)}
                placeholder="Integrity"
              />
            </div>
            <div className="w-24 space-y-1.5">
              <Label htmlFor="value-priority">Priority</Label>
              <Input
                id="value-priority"
                type="number"
                min={1}
                max={5}
                value={valuePriority}
                onChange={(event) => setValuePriority(event.target.value)}
              />
            </div>
            <Button type="submit" variant="outline" disabled={addValue.isPending}>
              Add
            </Button>
          </form>

          {values.data?.data.length === 0 ? (
            <EmptyState
              title="No values recorded"
              description="Values are the criteria you will use to judge your own decisions."
            />
          ) : (
            <ul className="divide-y">
              {values.data?.data.map((value) => (
                <li
                  key={value.id}
                  className="flex items-center justify-between gap-3 py-2"
                >
                  <span className="text-sm">{value.name}</span>
                  <span className="text-muted-foreground text-xs">
                    Priority {value.priority}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </>
  )
}
