import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import api, { errorMessage } from "@/lib/api"
import { monthKey, monthsToTarget } from "@/lib/savings"
import type { FinanceAccount } from "@/types/api"

export function SavingsDialog({ account, sources }: { account: FinanceAccount; sources: FinanceAccount[] }) {
  const plan = account.savings_plan
  const client = useQueryClient()
  const [label, setLabel] = useState(plan?.label ?? "")
  const [target, setTarget] = useState(plan?.target ?? "")
  const [monthly, setMonthly] = useState(plan && Number(plan.monthly) ? plan.monthly : "")
  const [months, setMonths] = useState<Record<string, string>>(plan?.months ?? {})
  const [source, setSource] = useState("")
  const url = `/finance/accounts/${account.id}/savings-plan`
  const done = (message: string) => () => { toast.success(message); void client.invalidateQueries() }
  const onError = (e: unknown) => toast.error(errorMessage(e))
  const body = () => ({ label: label.trim(), target: target || null, monthly: monthly || "0", months: Object.fromEntries(Object.entries(months).filter(([, v]) => v !== "")) })
  const save = useMutation({ mutationFn: () => api.put(url, body()), onSuccess: done("Plan saved"), onError })
  const record = useMutation({
    mutationFn: async () => { await api.put(url, body()); await api.post(`${url}/record`, { month: monthKey(), from_account_id: source || null }) },
    onSuccess: done("Added to savings"), onError,
  })
  const now = monthKey()
  const recorded = plan?.recorded ?? []
  const due = Number(months[now] || monthly || 0)
  const left = Number(target) > 0 ? monthsToTarget(Number(account.current_balance), Number(target), Number(monthly), Object.fromEntries(Object.entries(months).filter(([, v]) => v !== "")), recorded) : undefined
  const busy = save.isPending || record.isPending

  return (
    <Dialog>
      <DialogTrigger asChild><Button size="sm" variant="outline">{plan ? "Savings plan" : "Add a savings goal"}</Button></DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{account.name}</DialogTitle>
          <DialogDescription>Everything here is optional.</DialogDescription>
        </DialogHeader>
        <label className="text-sm">Saving for<Input value={label} maxLength={80} placeholder="Travel, an event…" onChange={(e) => setLabel(e.target.value)} /></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-sm">Target (R)<Input type="number" min="0" step="0.01" value={target} onChange={(e) => setTarget(e.target.value)} /></label>
          <label className="text-sm">Every month (R)<Input type="number" min="0" step="0.01" value={monthly} onChange={(e) => setMonthly(e.target.value)} /></label>
        </div>
        <details>
          <summary className="cursor-pointer py-2 text-sm">Set amounts month by month (0 skips)</summary>
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 12 }, (_, i) => monthKey(i)).map((key) => (
              <label key={key} className="text-xs">{key}<Input type="number" min="0" step="0.01" placeholder={monthly || "0"} value={months[key] ?? ""} onChange={(e) => setMonths({ ...months, [key]: e.target.value })} /></label>
            ))}
          </div>
        </details>
        <p role="status" className="text-sm font-medium">{left === undefined ? "Add a target to see how long it will take." : left === null ? "This plan does not reach the target yet." : left === 0 ? "Target reached." : `${left} more month${left === 1 ? "" : "s"} of saving to reach your target.`}</p>
        <Button disabled={busy} onClick={() => save.mutate()}>Save plan</Button>
        {recorded.includes(now) ? <p className="text-muted-foreground text-sm">This month has been added.</p> : due > 0 ? (
          <div className="space-y-2 border-t pt-3">
            <label className="block text-sm">Money comes from
              <select className="bg-card mt-1 h-10 w-full rounded-md border px-2" value={source} onChange={(e) => setSource(e.target.value)}>
                <option value="">New money (raises your total)</option>
                {sources.filter((s) => s.id !== account.id).map((s) => <option key={s.id} value={s.id}>{s.name} (total unchanged)</option>)}
              </select>
            </label>
            <Button className="w-full" variant="secondary" disabled={busy} onClick={() => record.mutate()}>Add R {due.toFixed(2)} for this month</Button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
