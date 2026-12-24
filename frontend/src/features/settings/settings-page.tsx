import { PalettePicker } from "@/features/settings/palette-picker"
import { useEffect, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Download } from "lucide-react"
import { toast } from "sonner"

import { ErrorState, Loading, PageHeader, SectionCard } from "@/components/common"
import { PAGE_OPTIONS } from "@/components/layout/nav"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { useAuth } from "@/features/auth/auth-context"
import api, { errorMessage } from "@/lib/api"
import type { UserSettings } from "@/types/api"

export function SettingsPage() {
  const queryClient = useQueryClient()
  const { user, logout } = useAuth()
  const [aiMode, setAiMode] = useState("disabled")
  const [aiModel, setAiModel] = useState("")
  const [allowJournalAi, setAllowJournalAi] = useState(false)
  const [allowAiAnalysis, setAllowAiAnalysis] = useState(true)
  const [theme, setTheme] = useState("dark")
  const [hiddenPages, setHiddenPages] = useState<string[]>(["food"])
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [busy, setBusy] = useState(false)

  const settings = useQuery({
    queryKey: ["settings"],
    queryFn: async () => (await api.get<UserSettings>("/settings")).data,
  })

  useEffect(() => {
    if (!settings.data) return
    setAiMode(settings.data.ai_mode)
    setAiModel(settings.data.ai_model ?? "")
    setAllowJournalAi(settings.data.allow_journal_ai)
    setAllowAiAnalysis(settings.data.allow_ai_analysis)
    setTheme(settings.data.theme)
    setHiddenPages(settings.data.hidden_pages ?? [])
  }, [settings.data])

  const save = useMutation({
    mutationFn: async () => api.patch("/settings", {
      ai_mode: aiMode,
      ai_model: aiModel || null,
      allow_journal_ai: allowJournalAi,
      allow_ai_analysis: allowAiAnalysis,
      theme,
      hidden_pages: hiddenPages,
    }),
    onSuccess: () => {
      toast.success("Settings saved")
      queryClient.invalidateQueries({ queryKey: ["settings"] })
      queryClient.invalidateQueries({ queryKey: ["coach", "context"] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const changePassword = useMutation({
    mutationFn: async () => api.put("/users/me/password", {
      current_password: currentPassword,
      new_password: newPassword,
    }),
    onSuccess: () => {
      toast.success("Password updated")
      setCurrentPassword("")
      setNewPassword("")
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  async function downloadExport() {
    setBusy(true)
    try {
      const response = await api.get("/export", { responseType: "blob" })
      const url = URL.createObjectURL(response.data as Blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = "personal-os-export.json"
      anchor.click()
      URL.revokeObjectURL(url)
      toast.success("Export downloaded")
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  function handleSettings(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  function handlePassword(event: FormEvent) {
    event.preventDefault()
    changePassword.mutate()
  }

  function togglePage(key: string, checked: boolean) {
    setHiddenPages((current) => checked
      ? [...new Set([...current, key])]
      : current.filter((page) => page !== key))
  }

  return (
    <>
      <PageHeader title="Settings and privacy" description="Control your workspace, privacy and which parts of Personal OS are visible." />

      {settings.isLoading ? <Loading rows={3} /> : null}
      {settings.error ? <ErrorState message={errorMessage(settings.error)} /> : null}

      <form className="space-y-4" onSubmit={handleSettings}>
        <SectionCard title="AI processing" description="Disabled means no data is sent anywhere, and every other module still works.">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Mode</Label>
                <Select value={aiMode} onValueChange={setAiMode}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="disabled">Disabled</SelectItem>
                    <SelectItem value="local">Local model</SelectItem>
                    <SelectItem value="private_cloud">Authorised provider</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ai-model">Model override</Label>
                <Input id="ai-model" value={aiModel} onChange={(event) => setAiModel(event.target.value)} placeholder="Leave blank to use the server default" />
              </div>
            </div>
            <label className="flex items-start gap-3 text-sm">
              <Checkbox checked={allowAiAnalysis} onCheckedChange={(value) => setAllowAiAnalysis(Boolean(value))} />
              <span>Allow the coach to analyse goals, habits and assessments.</span>
            </label>
            <label className="flex items-start gap-3 text-sm">
              <Checkbox checked={allowJournalAi} onCheckedChange={(value) => setAllowJournalAi(Boolean(value))} />
              <span>Allow journal entries that you explicitly marked to be shared as coaching context. Off by default.</span>
            </label>
            <PalettePicker />
            <div className="w-40 space-y-1.5">
              <Label>Light or dark</Label>
              <Select value={theme} onValueChange={setTheme}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="dark">Dark</SelectItem>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Page visibility" description="Hide modules you are not using. Hiding a page removes it from navigation and blocks its route; it does not delete its data.">
          <div className="grid gap-3 sm:grid-cols-2">
            {PAGE_OPTIONS.map((page) => (
              <label key={page.key} className="flex items-center gap-3 rounded-xl border p-3 text-sm">
                <Checkbox checked={hiddenPages.includes(page.key)} onCheckedChange={(value) => togglePage(page.key, Boolean(value))} />
                <span>{page.label}</span>
                {hiddenPages.includes(page.key) ? <span className="ml-auto text-xs text-muted-foreground">Hidden</span> : null}
              </label>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Food is hidden by default. You can restore it here whenever you are ready.</p>
        </SectionCard>

        <div className="flex justify-end">
          <Button type="submit" disabled={save.isPending || settings.isLoading}>Save settings</Button>
        </div>
      </form>

      <SectionCard title="Your data" description="Export includes journal entries, recommendations and the audit trail.">
        <Button variant="outline" onClick={downloadExport} disabled={busy}><Download /> {busy ? "Preparing…" : "Download JSON export"}</Button>
      </SectionCard>

      <SectionCard title="Account" description={user ? `Signed in as ${user.email}` : undefined}>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={handlePassword}>
          <div className="space-y-1.5">
            <Label htmlFor="current-password">Current password</Label>
            <Input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-password">New password</Label>
            <Input id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" variant="outline" disabled={changePassword.isPending || currentPassword.length < 8 || newPassword.length < 8}>Change password</Button>
          </div>
        </form>
        <Separator className="my-4" />
        <Button variant="ghost" onClick={logout}>Sign out</Button>
      </SectionCard>
    </>
  )
}
