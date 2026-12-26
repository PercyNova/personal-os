import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Pause, Play, Plus, XCircle, Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { EmptyState, ErrorState, Loading, PageHeader, SectionCard, StatCard } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import api, { errorMessage } from "@/lib/api"
import type { FinanceAccount, FinanceRecurringPayment, FinanceRecurringSummary, Page } from "@/types/api"

const money = (value: number | string) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 2 }).format(Number(value))
const categories = ["Housing","Utilities","Subscriptions","Insurance","Debt repayment","Transport","Education","Health","Entertainment","Other"]

export function FinanceRecurringPage() {
  const qc = useQueryClient()
  const [name,setName] = useState("")
  const [amount,setAmount] = useState("")
  const [category,setCategory] = useState("Subscriptions")
  const [accountId,setAccountId] = useState("")
  const [merchant,setMerchant] = useState("")
  const [startDate,setStartDate] = useState(new Date().toISOString().slice(0,10))
  const [term,setTerm] = useState("")
  const accounts = useQuery({queryKey:["finance-accounts"],queryFn:async()=>(await api.get<Page<FinanceAccount>>("/finance/accounts")).data})
  const payments = useQuery({queryKey:["finance-recurring"],queryFn:async()=>(await api.get<Page<FinanceRecurringPayment>>("/finance/recurring")).data})
  const summary = useQuery({queryKey:["finance-recurring-summary"],queryFn:async()=>(await api.get<FinanceRecurringSummary>("/finance/recurring/summary")).data})
  const refresh = () => {
    qc.invalidateQueries({queryKey:["finance-recurring"]})
    qc.invalidateQueries({queryKey:["finance-recurring-summary"]})
    qc.invalidateQueries({queryKey:["finance-overview"]})
    qc.invalidateQueries({queryKey:["finance-transactions"]})
    qc.invalidateQueries({queryKey:["finance-accounts"]})
  }
  const create = useMutation({
    mutationFn:async()=>api.post("/finance/recurring",{name:name.trim(),amount:Number(amount).toFixed(2),category:category.toLowerCase(),account_id:accountId,merchant:merchant.trim()||null,start_date:startDate,term_months:term.trim()===""?null:Number(term)}),
    onSuccess:()=>{toast.success("Recurring payment added");setName("");setAmount("");setMerchant("");setTerm("");refresh()},
    onError:e=>toast.error(errorMessage(e)),
  })
  const remove = useMutation({mutationFn:async(id:string)=>api.delete(`/finance/recurring/${id}`),onSuccess:()=>{toast.success("Recurring payment deleted; audit history retained");refresh()},onError:e=>toast.error(errorMessage(e))})
  const update = useMutation({
    mutationFn:async({id,values}:{id:string;values:Record<string,unknown>})=>api.patch(`/finance/recurring/${id}`,values),
    onSuccess:()=>{toast.success("Recurring payment updated");refresh()},
    onError:e=>toast.error(errorMessage(e)),
  })
  function submit(e:FormEvent) {
    e.preventDefault()
    if(!accountId||!name.trim()||Number(amount)<=0){toast.error("Enter a name, amount and account.");return}
    create.mutate()
  }
  const rows = payments.data?.data ?? []
  const accountRows = accounts.data?.data ?? []
  return <div className="space-y-4 sm:space-y-4">
    <PageHeader title="Recurring payments" description="Subscriptions, monthly instalments and other payments that repeat."/>
    <nav aria-label="Finance sections" className="flex w-full gap-1 overflow-x-auto rounded-xl border bg-card/70 p-1">
      {[["/finance","Overview"],["/finance/transactions","Transactions"],["/finance/accounts","Accounts & debt"],["/finance/recurring","Recurring"],["/finance/budgets","Budgets"]].map(([to,label])=><Button key={to} asChild size="sm" className="shrink-0" variant={to==="/finance/recurring"?"secondary":"ghost"}><Link to={to}>{label}</Link></Button>)}
    </nav>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
      <StatCard label="Monthly commitment" value={money(summary.data?.monthly_commitment??0)} hint="Active schedules"/>
      <StatCard label="Due this month" value={money(summary.data?.due_this_month??0)} hint="Scheduled this month"/>
      <StatCard label="Active payments" value={summary.data?.active_count??0} hint="Currently running"/>
      <StatCard label="Paused" value={summary.data?.paused_count??0} hint="Not counted in commitments"/>
    </div>
    {summary.data?.spending_by_category.length ? (
      <SectionCard title="Monthly commitment by category">
        <div className="w-full" style={{ height: summary.data.spending_by_category.length * 38 + 30 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart layout="vertical" data={summary.data.spending_by_category.map(c=>({name:c.category.replace("_"," "),amount:Number(c.amount)}))} margin={{left:8,right:12}}>
              <XAxis type="number" tick={{fontSize:11}}/>
              <YAxis type="category" dataKey="name" width={96} tick={{fontSize:11}}/>
              <Tooltip formatter={value=>[money(Number(value)),"Per month"]}/>
              <Bar dataKey="amount" fill="var(--primary)" radius={[0,8,8,0]}/>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>
    ) : null}
    <div className="grid min-w-0 gap-3 sm:gap-4 xl:grid-cols-[minmax(280px,.8fr)_minmax(0,1.5fr)]">
      <SectionCard title="Add recurring payment" description="Set the first payment date and choose a fixed term or no end date.">
        {accounts.isLoading?<Loading rows={3}/>:<form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5"><Label>Name</Label><Input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Netflix or phone instalment" required/></div>
          <div className="space-y-1.5"><Label>Amount per month (R)</Label><Input type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} required/></div>
          <div className="space-y-1.5"><Label>Category</Label><Select value={category} onValueChange={setCategory}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{categories.map(c=><SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1.5"><Label>Payment account</Label><Select value={accountId} onValueChange={setAccountId}><SelectTrigger><SelectValue placeholder="Choose account"/></SelectTrigger><SelectContent>{accountRows.map(a=><SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1.5"><Label>Provider / merchant</Label><Input value={merchant} onChange={e=>setMerchant(e.target.value)} placeholder="Optional"/></div>
          <div className="space-y-1.5"><Label>First payment date</Label><Input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} required/></div>
          <div className="space-y-1.5"><Label>Duration in months</Label><Input type="number" min="1" max="600" step="1" value={term} onChange={e=>setTerm(e.target.value)} placeholder="Leave blank for no end date"/><p className="text-xs text-muted-foreground">Enter any number of monthly payments, or leave blank for an ongoing payment.</p></div>
          <Button type="submit" className="w-full" disabled={create.isPending}><Plus className="mr-2 size-4"/>Add schedule</Button>
        </form>}
      </SectionCard>
      <div className="space-y-3 sm:space-y-4">
        <SectionCard title="Your recurring payments" description="Due payments are added to your transaction ledger automatically when Finance is opened.">
          {payments.isLoading?<Loading rows={5}/>:payments.error?<ErrorState message={errorMessage(payments.error)} retry={()=>payments.refetch()}/>:rows.length?<div className="divide-y">{rows.map(row=><RecurringRow key={row.id} row={row} accounts={accountRows} onUpdate={(values)=>update.mutate({id:row.id,values})} onDelete={()=>{if(window.confirm(`Permanently delete ${row.name}? Its audit history will be retained. Any transactions already generated from it will remain in your ledger.`))remove.mutate(row.id)}}/>)}</div>:<EmptyState title="No recurring payments" description="Add subscriptions and instalments to see your monthly commitments."/>}
        </SectionCard>
        {summary.data?.spending_by_category.length?<SectionCard title="Monthly commitments by category" description="Share of your active monthly recurring payments."><RecurringPie categories={summary.data.spending_by_category}/></SectionCard>:null}
      </div>
    </div>
  </div>
}

function RecurringPie({categories}:{categories:{category:string;amount:string}[]}) {
  const palette=["#8da69a","#c7a47d","#b5a8c8","#8ea8b8","#d1b6a8","#a8b69a","#c7c0a2","#9b9ba9"]
  const total=categories.reduce((sum,item)=>sum+Number(item.amount),0)
  let cursor=0
  const stops=categories.map((item,index)=>{const start=cursor;cursor+=total>0?Number(item.amount)/total*100:0;return `${palette[index%palette.length]} ${start}% ${cursor}%`}).join(", ")
  return <div className="grid gap-4 sm:grid-cols-[160px_1fr] sm:items-center">
    <div className="mx-auto grid size-40 place-items-center rounded-full border border-white/50 shadow-inner" style={{backgroundImage:`conic-gradient(${stops})`}} role="img" aria-label="Pie chart of recurring payment categories">
      <div className="grid size-24 place-items-center rounded-full border border-white/50 bg-card/90 text-center shadow-inner backdrop-blur"><span className="text-[10px] text-muted-foreground">Monthly total</span><strong className="text-sm tabular-nums">{money(total)}</strong></div>
    </div>
    <div className="space-y-2">{categories.map((item,index)=><div key={item.category} className="flex items-center justify-between gap-3 text-sm"><span className="flex min-w-0 items-center gap-2"><i className="size-2.5 shrink-0 rounded-full" style={{background:palette[index%palette.length]}}/><span className="truncate capitalize">{item.category}</span></span><strong className="tabular-nums">{money(item.amount)}</strong></div>)}</div>
  </div>
}

function RecurringRow({row,accounts,onUpdate,onDelete}:{row:FinanceRecurringPayment;accounts:FinanceAccount[];onUpdate:(values:Record<string,unknown>)=>void;onDelete:()=>void}) {
  const [amount,setAmount] = useState(row.amount)
  const [name,setName] = useState(row.name)
  const [accountId,setAccountId] = useState(row.account_id)
  const [category,setCategory] = useState(row.category)
  const [editing,setEditing] = useState(false)
  const statusLabel = row.status.charAt(0).toUpperCase()+row.status.slice(1)
  return <div className="space-y-2 py-3">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{row.name}</p><p className="text-xs text-muted-foreground capitalize">{row.category} · {row.account_name} · {row.status}</p><p className="text-xs text-muted-foreground">Next: {new Date(row.next_due_date+"T12:00:00").toLocaleDateString("en-ZA")}{row.term_months? ` · ${row.occurrences_created}/${row.term_months} payments`:" · No end date"}</p></div>
      <strong className="text-sm tabular-nums">{money(row.amount)}<span className="font-normal text-muted-foreground"> / month</span></strong>
    </div>
    {editing?<form className="glossy space-y-2 rounded-2xl p-3" onSubmit={e=>{e.preventDefault();if(!name.trim()||Number(amount)<=0||!accountId){toast.error("Enter a name, valid amount and account.");return}onUpdate({name:name.trim(),amount:Number(amount).toFixed(2),account_id:accountId,category:category.trim().toLowerCase()});setEditing(false)}}>
      <div className="space-y-1"><Label>Name</Label><Input value={name} onChange={e=>setName(e.target.value)} required/></div>
      <div className="grid gap-2 sm:grid-cols-2"><div className="space-y-1"><Label>Monthly amount (R)</Label><Input type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} required/></div><div className="space-y-1"><Label>Payment account</Label><Select value={accountId} onValueChange={setAccountId}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{accounts.filter(a=>!a.is_archived).map(a=><SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}</SelectContent></Select></div></div>
      <div className="space-y-1"><Label>Category</Label><Input value={category} onChange={e=>setCategory(e.target.value)}/></div>
      <div className="flex gap-2"><Button type="submit" size="sm">Save changes</Button><Button type="button" size="sm" variant="outline" onClick={()=>setEditing(false)}>Cancel</Button></div>
    </form>:null}
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant="outline" onClick={()=>setEditing(!editing)}><Pencil className="mr-1 size-3"/>Edit</Button>
      {row.status!=="cancelled"&&row.status!=="completed"?<>
        {row.status==="active"?<Button size="sm" variant="ghost" onClick={()=>onUpdate({status:"paused"})}><Pause className="mr-1 size-3"/>Pause</Button>:<Button size="sm" variant="ghost" onClick={()=>onUpdate({status:"active"})}><Play className="mr-1 size-3"/>Resume</Button>}
        <Button size="sm" variant="ghost" className="text-destructive" onClick={()=>onUpdate({status:"cancelled"})}><XCircle className="mr-1 size-3"/>Cancel</Button>
      </>:<span className="text-xs text-muted-foreground">{statusLabel}</span>}
      <Button size="sm" variant="ghost" className="text-destructive" onClick={onDelete}><Trash2 className="mr-1 size-3"/>Delete</Button>
    </div>
  </div>
}
