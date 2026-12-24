import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"

import { ErrorState, Loading } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import api, { errorMessage } from "@/lib/api"
import type { LifeDimension, Profile } from "@/types/api"

const STEPS = [
  "Introduction",
  "Values",
  "Baseline",
  "Current identity",
  "Desired identity",
  "Challenges",
  "First goal",
  "Coaching calibration",
]

export function OnboardingPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [busy, setBusy] = useState(false)
  const [displayName, setDisplayName] = useState("")
  const [timezone, setTimezone] = useState("Africa/Johannesburg")
  const [valueOne, setValueOne] = useState("")
  const [valueTwo, setValueTwo] = useState("")
  const [valueThree, setValueThree] = useState("")
  const [scores, setScores] = useState<Record<string, string>>({})
  const [currentIdentity, setCurrentIdentity] = useState("")
  const [desiredIdentity, setDesiredIdentity] = useState("")
  const [challenges, setChallenges] = useState("")
  const [goalTitle, setGoalTitle] = useState("")
  const [goalDimension, setGoalDimension] = useState<string>("")
  const [goalTarget, setGoalTarget] = useState("")
  const [aiMode, setAiMode] = useState("disabled")
  const [allowJournalAi, setAllowJournalAi] = useState(false)

  const profile = useQuery({
    queryKey: ["profile"],
    queryFn: async () => (await api.get<Profile>("/profile")).data,
  })
  const dimensions = useQuery({
    queryKey: ["dimensions"],
    queryFn: async () => (await api.get<LifeDimension[]>("/dimensions")).data,
  })

  useEffect(() => {
    if (!profile.data) return
    setDisplayName(profile.data.display_name ?? "")
    setTimezone(profile.data.timezone)
    setCurrentIdentity(profile.data.current_identity_statement ?? "")
    setDesiredIdentity(profile.data.desired_identity_statement ?? "")
    setStep(Math.min(profile.data.onboarding_step, STEPS.length - 1))
  }, [profile.data])

  const percent = useMemo(() => ((step + 1) / STEPS.length) * 100, [step])

  async function persistStep(nextStep: number) {
    await api.patch("/profile", { onboarding_step: Math.min(nextStep, 7) })
  }

  async function saveCurrentStep() {
    if (step === 0) {
      await api.patch("/profile", { display_name: displayName, timezone })
    }
    if (step === 1) {
      const values = [valueOne, valueTwo, valueThree]
        .map((name) => name.trim())
        .filter(Boolean)
      for (const [index, name] of values.entries()) {
        await api.post("/identity/values", { name, priority: index + 1 })
      }
    }
    if (step === 2 && dimensions.data) {
      for (const dimension of dimensions.data) {
        const raw = scores[dimension.id]
        if (!raw) continue
        await api.post("/assessments", {
          dimension_id: dimension.id,
          assessment_type: "numeric",
          score: Number(raw),
          unit: "1-10 self rating",
        })
      }
    }
    if (step === 3) {
      await api.patch("/profile", {
        current_identity_statement: currentIdentity,
      })
    }
    if (step === 4) {
      await api.patch("/profile", {
        desired_identity_statement: desiredIdentity,
      })
    }
    if (step === 5) {
      const lines = challenges
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
      for (const statement of lines) {
        await api.post("/identity/attributes", {
          category: "limiting_behaviour",
          statement,
        })
      }
    }
    if (step === 6 && goalTitle.trim()) {
      await api.post("/goals", {
        title: goalTitle.trim(),
        status: "active",
        dimension_id: goalDimension || null,
        target_date: goalTarget || null,
      })
    }
    if (step === 7) {
      await api.patch("/settings", {
        ai_mode: aiMode,
        allow_journal_ai: allowJournalAi,
      })
    }
  }

  async function handleContinue() {
    setBusy(true)
    try {
      await saveCurrentStep()
      if (step === STEPS.length - 1) {
        await api.post("/profile/onboarding/complete")
        toast.success("Baseline established")
        navigate("/")
        return
      }
      await persistStep(step + 1)
      setStep(step + 1)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  function handleSkip() {
    if (step === STEPS.length - 1) return
    setStep(step + 1)
    persistStep(step + 1).catch(() => undefined)
  }

  if (profile.isLoading) {
    return (
      <div className="mx-auto max-w-2xl p-4">
        <Loading rows={3} />
      </div>
    )
  }
  if (profile.error) {
    return (
      <div className="mx-auto max-w-2xl p-4">
        <ErrorState message={errorMessage(profile.error)} />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4 py-10 md:p-4">
      <div className="space-y-2">
        <p className="text-muted-foreground text-xs font-semibold uppercase tracking-[0.2em]">
          Personal OS setup
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">{STEPS[step]}</h1>
        <p className="text-muted-foreground text-sm">
          Step {step + 1} of {STEPS.length}. Progress saves as you go.
        </p>
        <Progress value={percent} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{STEPS[step]}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {step === 0 ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="name">What should this system call you?</Label>
                <Input
                  id="name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Your name"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="timezone">Timezone</Label>
                <Input
                  id="timezone"
                  value={timezone}
                  onChange={(event) => setTimezone(event.target.value)}
                />
              </div>
            </>
          ) : null}

          {step === 1 ? (
            <>
              <p className="text-muted-foreground text-sm">
                List up to three values you would protect when they become
                inconvenient.
              </p>
              <Input
                value={valueOne}
                onChange={(event) => setValueOne(event.target.value)}
                placeholder="1. Integrity"
              />
              <Input
                value={valueTwo}
                onChange={(event) => setValueTwo(event.target.value)}
                placeholder="2. Mastery"
              />
              <Input
                value={valueThree}
                onChange={(event) => setValueThree(event.target.value)}
                placeholder="3. Independence"
              />
            </>
          ) : null}

          {step === 2 ? (
            <>
              <p className="text-muted-foreground text-sm">
                Rate each dimension from 1 to 10. Leave blank to skip. Your
                explanation matters more than the number.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {dimensions.data?.map((dimension) => (
                  <div key={dimension.id} className="flex items-center gap-3">
                    <span className="w-28 text-sm">{dimension.name}</span>
                    <Input
                      type="number"
                      min={0}
                      max={10}
                      step={0.5}
                      value={scores[dimension.id] ?? ""}
                      onChange={(event) =>
                        setScores({
                          ...scores,
                          [dimension.id]: event.target.value,
                        })
                      }
                      aria-label={`${dimension.name} score`}
                    />
                  </div>
                ))}
              </div>
            </>
          ) : null}

          {step === 3 ? (
            <Textarea
              value={currentIdentity}
              onChange={(event) => setCurrentIdentity(event.target.value)}
              rows={5}
              placeholder="Right now I am someone who..."
            />
          ) : null}

          {step === 4 ? (
            <Textarea
              value={desiredIdentity}
              onChange={(event) => setDesiredIdentity(event.target.value)}
              rows={5}
              placeholder="I am becoming someone who..."
            />
          ) : null}

          {step === 5 ? (
            <>
              <p className="text-muted-foreground text-sm">
                One per line. These are recorded as unverified observations, not
                judgements.
              </p>
              <Textarea
                value={challenges}
                onChange={(event) => setChallenges(event.target.value)}
                rows={5}
                placeholder="I avoid work that could reveal a limitation."
              />
            </>
          ) : null}

          {step === 6 ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="goal">First goal</Label>
                <Input
                  id="goal"
                  value={goalTitle}
                  onChange={(event) => setGoalTitle(event.target.value)}
                  placeholder="Train four times per week for four weeks"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Dimension</Label>
                  <Select value={goalDimension} onValueChange={setGoalDimension}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a dimension" />
                    </SelectTrigger>
                    <SelectContent>
                      {dimensions.data?.map((dimension) => (
                        <SelectItem key={dimension.id} value={dimension.id}>
                          {dimension.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="target">Target date</Label>
                  <Input
                    id="target"
                    type="date"
                    value={goalTarget}
                    onChange={(event) => setGoalTarget(event.target.value)}
                  />
                </div>
              </div>
            </>
          ) : null}

          {step === 7 ? (
            <>
              <div className="space-y-1.5">
                <Label>AI processing</Label>
                <Select value={aiMode} onValueChange={setAiMode}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="disabled">Disabled</SelectItem>
                    <SelectItem value="local">Local model</SelectItem>
                    <SelectItem value="private_cloud">Authorised provider</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-muted-foreground text-xs">
                  The application stays fully usable with AI disabled.
                </p>
              </div>
              <label className="flex items-start gap-3 text-sm">
                <Checkbox
                  checked={allowJournalAi}
                  onCheckedChange={(value) => setAllowJournalAi(Boolean(value))}
                />
                <span>
                  Allow journal entries marked for AI processing to be included in
                  coaching context.
                </span>
              </label>
            </>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          onClick={() => setStep(Math.max(0, step - 1))}
          disabled={step === 0 || busy}
        >
          Back
        </Button>
        <div className="flex gap-2">
          {step > 0 && step < STEPS.length - 1 ? (
            <Button variant="ghost" onClick={handleSkip} disabled={busy}>
              Skip
            </Button>
          ) : null}
          <Button onClick={handleContinue} disabled={busy}>
            {busy
              ? "Saving…"
              : step === STEPS.length - 1
                ? "Finish setup"
                : "Continue"}
          </Button>
        </div>
      </div>
    </div>
  )
}
