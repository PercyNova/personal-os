import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { EmptyState, ErrorState, Loading, PageHeader, SectionCard, StatCard } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import api, { errorMessage } from "@/lib/api"
import type { FinanceBudgetSummary, FinanceBudget } from "@/types/api"

const money = (value: number | string) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 2 }).format(Number(value))
const categories = ["Groceries","Transport","Housing","Utilities","Eating out","Shopping","Health","Subscriptions","Entertainment","Education","Travel","Personal care","Other"]

function monthValue() { return new Date().toISOString().slice(0, 7) + "-01" }

export function FinanceBudgetsPage() {
  const qc = useQueryClient()
  const [month, setMonth] = useState(monthValue())
  const [category, setCategory] = useState("groceries")
  const [amount, setAmount] = useState("")
  const [rollover, setRollover] = useState(false)
  const query = useQuery({
    queryKey: ["finance-budgets", month],
    queryFn: async () => (await api.get<FinanceBudgetSummary>(`/finance/budgets?month_start=${month}`)).data,
  })
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["finance-budgets"] })
    qc.invalidateQueries({ queryKey: ["finance-overview"] })
  }
  const save = useMutation({
    mutationFn: async () => api.post("/finance/budgets", { category, month_start: month, amount: Number(amount).toFixed(2), rollover_enabled: rollover }),
    onSuccess: () => { toast.success("Budget saved"); setAmount(""); refresh() },
    onError: e => toast.error(errorMessage(e)),
  })
  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/finance/budgets/${id}`),
    onSuccess: () => { toast.success("Budget removed"); refresh() },
    onError: e => toast.error(errorMessage(e)),
  })
  function submit(e: FormEvent) {
    e.preventDefault()
    if (Number(amount) <= 0) { toast.error("Enter a budget greater than zero."); return }
    save.mutate()
  }
  const data = query.data
  return <div className="space-y-4 sm:space-y-6">
    <PageHeader title="Budgets" description="Set category limits, track actual spending and carry unused money forward."/>
    <nav aria-label="Finance sections" className="flex w-full gap-1 overflow-x-auto rounded-xl border bg-card/70 p-1">
      {[[ "/finance","Overview"],["/finance/transactions","Transactions"],["/finance/accounts","Accounts & debt"],["/finance/recurring","Recurring"],["/finance/budgets","Budgets"]].map(([to,label])=><Button key={to} asChild size="sm" className="shrink-0" variant={to==="/finance/budgets"?"secondary":"ghost"}><Link to={to}>{label}</Link></Button>)}
    </nav>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-1.5"><Label htmlFor="budget-month">Budget month</Label><Input id="budget-month" type="month" value={month.slice(0,7)} onChange={e=>setMonth(e.target.value+"-01")} className="w-48"/></div>
    </div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
      <StatCard label="Planned budget" value={money(data?.total_budget??0)} hint="Category allocations"/>
      <StatCard label="Spent" value={money(data?.total_spent??0)} hint="Expenses less refunds"/>
      <StatCard label="Available" value={money(data?.total_available??0)} hint="Including eligible rollover"/>
      <StatCard label="Remaining" value={money(data?.total_remaining??0)} hint="Can be negative if overspent"/>
    </div>
    <div className="grid min-w-0 gap-3 sm:gap-4 xl:grid-cols-[minmax(260px,.75fr)_minmax(0,1.5fr)]">
      <SectionCard title="Set a category budget" description="Saving the same category again updates its budget for this month.">
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5"><Label>Category</Label><Select value={category} onValueChange={setCategory}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{categories.map(c=><SelectItem key={c} value={c.toLowerCase()}>{c}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1.5"><Label>Monthly amount (R)</Label><Input type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} required/></div>
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3"><div><Label htmlFor="budget-rollover">Roll over unused money</Label><p className="text-xs text-muted-foreground">Add last month's unused allocation.</p></div><input id="budget-rollover" type="checkbox" checked={rollover} onChange={e=>setRollover(e.target.checked)} className="size-4 accent-primary"/></div>
          <Button className="w-full" type="submit" disabled={save.isPending}><Plus className="mr-2 size-4"/>Save budget</Button>
        </form>
      </SectionCard>
      <SectionCard title="Category budgets" description="Progress is calculated from recorded expenses and refunds.">
        {query.isLoading?<Loading rows={5}/>:query.error?<ErrorState message={errorMessage(query.error)} retry={()=>query.refetch()}/>:data?.budgets.length?<div className="divide-y">{data.budgets.map((b: FinanceBudget)=>{
          const pct = b.available > 0 ? Math.max(0, Number(b.spent)/Number(b.available)*100) : 0
          const over = Number(b.remaining) < 0
          return <div key={b.id} className="space-y-2 py-3">
            <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-sm font-semibold capitalize">{b.category}</p><p className="text-xs text-muted-foreground">{b.rollover_enabled? `Includes ${money(b.rollover_amount)} rollover`:"No rollover"}</p></div><div className="text-right"><p className="text-sm font-semibold tabular-nums">{money(b.spent)} / {money(b.available)}</p><p className={`text-xs ${over?"text-destructive":"text-muted-foreground"}`}>{over? `${money(Math.abs(Number(b.remaining)))} over`:`${money(b.remaining)} left`}</p></div></div>
            <div className="h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${over?"bg-destructive":"bg-primary"}`} style={{width:`${Math.min(100,pct)}%`}}/></div>
            <div className="flex justify-end"><Button size="sm" variant="ghost" className="h-7 text-xs text-muted-foreground" onClick={()=>remove.mutate(b.id)} disabled={remove.isPending}><Trash2 className="mr-1 size-3"/>Remove</Button></div>
          </div>
        })}</div>:<EmptyState title="No budgets for this month" description="Create category budgets to compare planned and actual spending."/>}
      </SectionCard>
    </div>
  </div>
}
