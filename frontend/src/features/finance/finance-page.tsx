import { useMemo, useState, type FormEvent, type ReactNode } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Plus } from "lucide-react"
import { Link, useLocation } from "react-router-dom"
import { toast } from "sonner"

import { EmptyState, ErrorState, Loading, PageHeader, SectionCard, StatCard } from "@/components/common"
import { BalanceStone, CardGradientPicker, Debts, Vessels } from "@/features/finance/account-shelf"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import api, { errorMessage } from "@/lib/api"
import type { FinanceAccount, FinanceOverview, FinanceTransaction, Page } from "@/types/api"

const money = (value: number | string) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 2 }).format(Number(value))
const accountTypes = [{value:"bank",label:"Bank account"},{value:"cash",label:"Cash"},{value:"savings",label:"Savings account"},{value:"credit_card",label:"Credit card"},{value:"loan",label:"Loan"}]
const categories = ["Groceries","Transport","Housing","Utilities","Eating out","Shopping","Health","Subscriptions","Entertainment","Education","Travel","Personal care","Other"]

function FinanceNav() {
  const { pathname } = useLocation()
  const links = [{to:"/finance",label:"Overview"},{to:"/finance/transactions",label:"Transactions"},{to:"/finance/accounts",label:"Accounts & debt"},{to:"/finance/recurring",label:"Recurring"},{to:"/finance/budgets",label:"Budgets"}]
  return <nav aria-label="Finance sections" className="flex w-full gap-1 overflow-x-auto rounded-xl border bg-card/70 p-1">
    {links.map((item)=><Button key={item.to} asChild size="sm" className="shrink-0" variant={pathname===item.to?"secondary":"ghost"}><Link to={item.to}>{item.label}</Link></Button>)}
  </nav>
}
function Layout({title,description,children}:{title:string;description:string;children:ReactNode}) {
  return <div className="space-y-4 sm:space-y-4"><PageHeader title={title} description={description}/><FinanceNav/>{children}</div>
}
function TransactionRow({tx,onDelete,onEdit}:{tx:FinanceTransaction;onDelete?:(id:string)=>void;onEdit?:(tx:FinanceTransaction)=>void}) {
  const income = tx.transaction_type==="income" || tx.transaction_type==="refund"
  const transfer = tx.transaction_type==="transfer"
  return <div className="flex items-center gap-3 py-3">
    <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted">{transfer?<ArrowLeftRight className="size-4"/>:income?<ArrowDownLeft className="size-4 text-[var(--success)]"/>:<ArrowUpRight className="size-4 text-destructive"/>}</div>
    <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{tx.merchant||tx.description||tx.category}</p><p className="truncate text-xs text-muted-foreground">{tx.account_name}{tx.destination_account_name?` → ${tx.destination_account_name}`:""} · {new Date(tx.occurred_at).toLocaleDateString("en-ZA")}</p></div>
    <div className="shrink-0 text-right"><p className={`text-sm font-semibold tabular-nums ${income?"text-[var(--success)]":""}`}>{income?"+":transfer?"":"−"}{money(tx.amount)}</p>{onEdit||onDelete?<div className="flex justify-end gap-2">{onEdit?<button className="text-xs text-muted-foreground underline" onClick={()=>onEdit(tx)}>Edit</button>:null}{onDelete?<button className="text-xs text-destructive underline" onClick={()=>onDelete(tx.id)}>Delete</button>:null}</div>:null}</div>
  </div>
}

export function FinanceOverviewPage() {
  const overview=useQuery({queryKey:["finance-overview"],queryFn:async()=>(await api.get<FinanceOverview>("/finance/overview")).data})
  const recent=useQuery({queryKey:["finance-transactions",8],queryFn:async()=>(await api.get<Page<FinanceTransaction>>("/finance/transactions?limit=8")).data})
  const recurring=useQuery({queryKey:["finance-recurring-summary"],queryFn:async()=>(await api.get<import("@/types/api").FinanceRecurringSummary>("/finance/recurring/summary")).data})
  if(overview.isLoading)return <Loading rows={5}/>
  if(overview.error||!overview.data)return <ErrorState message={errorMessage(overview.error)} retry={()=>overview.refetch()}/>
  const d=overview.data
  return <Layout title="Finance" description="Understand what comes in, what goes out, what you owe and what you have.">
    <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-5">
      <StatCard label="Income this month" value={money(d.month_income)} hint="Recorded income"/>
      <StatCard label="Spending this month" value={money(d.month_spending)} hint="Expenses, less refunds"/>
      <StatCard label="Total debt" value={money(d.total_debt)} hint="Credit cards and loans"/>
      <StatCard label="Monthly commitments" value={money(recurring.data?.monthly_commitment??0)} hint={`${recurring.data?.active_count??0} active recurring payments`}/>
      <StatCard label="Net worth" value={money(d.net_worth)} hint="Assets minus debt"/>
    </div>
    <div className="grid min-w-0 gap-3 sm:gap-4 lg:grid-cols-[1.2fr_1fr]">
      <SectionCard title="Monthly spending" description="Transfers between your own accounts are excluded from spending.">
        <div className="mb-4 grid grid-cols-2 gap-3"><div className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Net this month</p><p className="mt-1 text-xl font-semibold tabular-nums">{money(d.month_net)}</p></div><div className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Accounts tracked</p><p className="mt-1 text-xl font-semibold">{d.account_count}</p></div></div>
        {d.spending_by_category.length?d.spending_by_category.slice(0,7).map(x=><div key={x.category} className="mb-3 space-y-1"><div className="flex justify-between gap-2 text-sm"><span>{x.category}</span><strong className="tabular-nums">{money(x.amount)}</strong></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{width:`${Math.min(100,Number(d.month_spending)>0?Number(x.amount)/Number(d.month_spending)*100:0)}%`}}/></div></div>):<EmptyState title="No spending recorded" description="Your category breakdown will appear after you add expenses."/>}
      </SectionCard>
      <SectionCard title="Financial position" description="Balances are calculated from opening balances and recorded transactions.">
        <div className="space-y-3"><div className="flex justify-between gap-2 text-sm"><span className="text-muted-foreground">Assets</span><strong>{money(d.total_assets)}</strong></div><div className="flex justify-between gap-2 text-sm"><span className="text-muted-foreground">Outstanding debt</span><strong>{money(d.total_debt)}</strong></div><div className="flex justify-between gap-2 border-t pt-3"><span className="font-medium">Net worth</span><strong className="text-lg">{money(d.net_worth)}</strong></div></div>
        <div className="mt-5 flex flex-wrap gap-2"><Button asChild size="sm"><Link to="/finance/transactions"><Plus className="mr-1 size-4"/>Add transaction</Link></Button><Button asChild size="sm" variant="outline"><Link to="/finance/accounts">Manage accounts</Link></Button></div>
      </SectionCard>
    </div>
    <SectionCard title="Recent activity" actions={<Button asChild size="sm" variant="ghost"><Link to="/finance/transactions">View all</Link></Button>}>
      {recent.data?.data.length?<div className="divide-y">{recent.data.data.map(tx=><TransactionRow key={tx.id} tx={tx}/>)}</div>:<EmptyState title="Your ledger is empty" description="Add an account and record your first transaction." action={<Button asChild><Link to="/finance/accounts">Add an account</Link></Button>}/>}
    </SectionCard>
  </Layout>
}

export function FinanceTransactionsPage() {
  const qc=useQueryClient()
  const [type,setType]=useState("expense"),[accountId,setAccountId]=useState(""),[destinationId,setDestinationId]=useState("")
  const [amount,setAmount]=useState(""),[category,setCategory]=useState("Groceries"),[merchant,setMerchant]=useState(""),[description,setDescription]=useState("")
  const [date,setDate]=useState(new Date().toISOString().slice(0,16))
  const [editingTx,setEditingTx]=useState<FinanceTransaction|null>(null)
  const [editAmount,setEditAmount]=useState(""),[editAccount,setEditAccount]=useState(""),[editDestination,setEditDestination]=useState(""),[editType,setEditType]=useState("expense"),[editCategory,setEditCategory]=useState(""),[editMerchant,setEditMerchant]=useState(""),[editDescription,setEditDescription]=useState(""),[editDate,setEditDate]=useState("")
  const accounts=useQuery({queryKey:["finance-accounts"],queryFn:async()=>(await api.get<Page<FinanceAccount>>("/finance/accounts")).data})
  const transactions=useQuery({queryKey:["finance-transactions"],queryFn:async()=>(await api.get<Page<FinanceTransaction>>("/finance/transactions")).data})
  const refresh=()=>{qc.invalidateQueries({queryKey:["finance-transactions"]});qc.invalidateQueries({queryKey:["finance-overview"]});qc.invalidateQueries({queryKey:["finance-accounts"]})}
  const save=useMutation({mutationFn:async()=>api.post("/finance/transactions",{account_id:accountId,destination_account_id:type==="transfer"?destinationId:null,transaction_type:type,amount:Number(amount).toFixed(2),category:category.toLowerCase(),merchant:merchant.trim()||null,description:description.trim()||null,occurred_at:new Date(date).toISOString()}),onSuccess:()=>{toast.success("Transaction saved");setAmount("");setMerchant("");setDescription("");refresh()},onError:e=>toast.error(errorMessage(e))})
  const edit=useMutation({mutationFn:async()=>api.patch(`/finance/transactions/${editingTx!.id}`,{account_id:editAccount,destination_account_id:editType==="transfer"?editDestination:null,transaction_type:editType,amount:Number(editAmount).toFixed(2),category:editCategory.trim().toLowerCase()||"other",merchant:editMerchant.trim()||null,description:editDescription.trim()||null,occurred_at:new Date(editDate).toISOString()}),onSuccess:()=>{toast.success("Transaction updated");setEditingTx(null);refresh()},onError:e=>toast.error(errorMessage(e))})
  const remove=useMutation({mutationFn:async(id:string)=>api.delete(`/finance/transactions/${id}`),onSuccess:()=>{toast.success("Transaction deleted");refresh()},onError:e=>toast.error(errorMessage(e))})
  function startEdit(tx:FinanceTransaction){setEditingTx(tx);setEditAmount(tx.amount);setEditAccount(tx.account_id);setEditDestination(tx.destination_account_id??"");setEditType(tx.transaction_type);setEditCategory(tx.category);setEditMerchant(tx.merchant??"");setEditDescription(tx.description??"");setEditDate(new Date(tx.occurred_at).toISOString().slice(0,16))}
  const rows=transactions.data?.data??[], accountsData=accounts.data?.data??[]
  function submit(e:FormEvent){e.preventDefault();if(!accountId||Number(amount)<=0||(type==="transfer"&&!destinationId)){toast.error("Choose an account and enter a valid amount.");return}save.mutate()}
  return <Layout title="Transactions" description="Manually record income, expenses, refunds and transfers.">
    <div className="grid min-w-0 gap-3 sm:gap-4 xl:grid-cols-[minmax(280px,.8fr)_minmax(0,1.5fr)]">
      <SectionCard title="Add transaction" description="A card purchase is an expense. Paying the card is a transfer, so it is not counted twice.">
        {accounts.isLoading?<Loading rows={3}/>:accountsData.length?<form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5"><Label>Type</Label><Select value={type} onValueChange={setType}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="expense">Expense</SelectItem><SelectItem value="income">Income</SelectItem><SelectItem value="transfer">Transfer</SelectItem><SelectItem value="refund">Refund</SelectItem><SelectItem value="interest">Interest / fee</SelectItem></SelectContent></Select></div>
          <div className="space-y-1.5"><Label>Amount (R)</Label><Input type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} required/></div>
          <div className="space-y-1.5"><Label>{type==="transfer"?"From account":"Account"}</Label><Select value={accountId} onValueChange={setAccountId}><SelectTrigger><SelectValue placeholder="Choose account"/></SelectTrigger><SelectContent>{accountsData.map(a=><SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}</SelectContent></Select></div>
          {type==="transfer"?<div className="space-y-1.5"><Label>To account</Label><Select value={destinationId} onValueChange={setDestinationId}><SelectTrigger><SelectValue placeholder="Choose destination"/></SelectTrigger><SelectContent>{accountsData.filter(a=>a.id!==accountId).map(a=><SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}</SelectContent></Select></div>:<><div className="space-y-1.5"><Label>Category</Label><Select value={category} onValueChange={setCategory}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{categories.map(c=><SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1.5"><Label>Merchant / source</Label><Input value={merchant} onChange={e=>setMerchant(e.target.value)} placeholder="e.g. Pick n Pay"/></div></>}
          <div className="space-y-1.5"><Label>Description</Label><Input value={description} onChange={e=>setDescription(e.target.value)}/></div>
          <div className="space-y-1.5"><Label>Date and time</Label><Input type="datetime-local" value={date} onChange={e=>setDate(e.target.value)} required/></div>
          <Button type="submit" className="w-full" disabled={save.isPending}>Save transaction</Button>
        </form>:<EmptyState title="Add an account first" description="Transactions need an account to update." action={<Button asChild><Link to="/finance/accounts">Create account</Link></Button>}/>}
      </SectionCard>
      <SectionCard title="Transaction history" description={`${transactions.data?.count??0} recorded transaction(s)`}>
        {editingTx?<form className="glossy mb-4 space-y-3 rounded-2xl p-3" onSubmit={e=>{e.preventDefault();if(!editAccount||Number(editAmount)<=0||(editType==="transfer"&&!editDestination)){toast.error("Check the transaction details.");return}edit.mutate()}}>
          <div className="flex items-center justify-between"><p className="font-medium">Edit transaction</p><button type="button" className="text-xs underline" onClick={()=>setEditingTx(null)}>Cancel</button></div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1"><Label>Type</Label><Select value={editType} onValueChange={setEditType}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="expense">Expense</SelectItem><SelectItem value="income">Income</SelectItem><SelectItem value="transfer">Transfer</SelectItem><SelectItem value="refund">Refund</SelectItem><SelectItem value="interest">Interest / fee</SelectItem></SelectContent></Select></div>
            <div className="space-y-1"><Label>Amount (R)</Label><Input type="number" min="0.01" step="0.01" value={editAmount} onChange={e=>setEditAmount(e.target.value)} required/></div>
            <div className="space-y-1"><Label>Account</Label><Select value={editAccount} onValueChange={setEditAccount}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{accountsData.map(a=><SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}</SelectContent></Select></div>
            {editType==="transfer"?<div className="space-y-1"><Label>Destination</Label><Select value={editDestination} onValueChange={setEditDestination}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{accountsData.filter(a=>a.id!==editAccount).map(a=><SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}</SelectContent></Select></div>:null}
            <div className="space-y-1"><Label>Category</Label><Input value={editCategory} onChange={e=>setEditCategory(e.target.value)}/></div><div className="space-y-1"><Label>Merchant</Label><Input value={editMerchant} onChange={e=>setEditMerchant(e.target.value)}/></div><div className="space-y-1"><Label>Description</Label><Input value={editDescription} onChange={e=>setEditDescription(e.target.value)}/></div><div className="space-y-1"><Label>Date and time</Label><Input type="datetime-local" value={editDate} onChange={e=>setEditDate(e.target.value)} required/></div>
          </div><Button type="submit" disabled={edit.isPending}>Save changes</Button>
        </form>:null}
        {transactions.isLoading?<Loading rows={5}/>:transactions.error?<ErrorState message={errorMessage(transactions.error)} retry={()=>transactions.refetch()}/>:rows.length?<div className="divide-y">{rows.map(tx=><TransactionRow key={tx.id} tx={tx} onEdit={startEdit} onDelete={id=>{if(window.confirm("Delete this transaction? Its details will remain in the audit history."))remove.mutate(id)}}/>)}</div>:<EmptyState title="No transactions yet" description="Your activity will appear here once you start recording it."/>}
      </SectionCard>
    </div>
  </Layout>
}

export function FinanceAccountsPage() {
  const qc=useQueryClient()
  const [name,setName]=useState(""),[type,setType]=useState("bank"),[institution,setInstitution]=useState(""),[balance,setBalance]=useState("0"),[limit,setLimit]=useState(""),[savingsGoal,setSavingsGoal]=useState(""),[targetAmount,setTargetAmount]=useState(""),[targetDate,setTargetDate]=useState(""),[gradient,setGradient]=useState("mist")
  const [editingAccount,setEditingAccount]=useState<FinanceAccount|null>(null),[editName,setEditName]=useState(""),[editInstitution,setEditInstitution]=useState(""),[editGradient,setEditGradient]=useState("mist")
  const accounts=useQuery({queryKey:["finance-accounts"],queryFn:async()=>(await api.get<Page<FinanceAccount>>("/finance/accounts")).data})
  const create=useMutation({mutationFn:async()=>api.post("/finance/accounts",{name:name.trim(),account_type:type,institution:institution.trim()||null,opening_balance:Number(balance).toFixed(2),credit_limit:type==="credit_card"&&limit?Number(limit).toFixed(2):null,savings_goal:type==="savings"&&savingsGoal.trim()?savingsGoal.trim():null,target_amount:type==="savings"&&targetAmount?Number(targetAmount).toFixed(2):null,target_date:type==="savings"&&targetDate?targetDate:null,card_gradient:gradient}),onSuccess:()=>{toast.success("Account added");setName("");setInstitution("");setBalance("0");setLimit("");setSavingsGoal("");setTargetAmount("");setTargetDate("");setGradient("mist");qc.invalidateQueries({queryKey:["finance-accounts"]});qc.invalidateQueries({queryKey:["finance-overview"]})},onError:e=>toast.error(errorMessage(e))})
  const updateAccount=useMutation({mutationFn:async()=>api.patch(`/finance/accounts/${editingAccount!.id}`,{name:editName.trim(),institution:editInstitution.trim()||null,card_gradient:editGradient}),onSuccess:()=>{toast.success("Account updated");setEditingAccount(null);qc.invalidateQueries({queryKey:["finance-accounts"]})},onError:e=>toast.error(errorMessage(e))})
  const deleteAccount=useMutation({mutationFn:async(id:string)=>api.delete(`/finance/accounts/${id}`),onSuccess:(response)=>{toast.success(response.data?.message??"Account removed");setEditingAccount(null);qc.invalidateQueries({queryKey:["finance-accounts"]});qc.invalidateQueries({queryKey:["finance-overview"]})},onError:e=>toast.error(errorMessage(e))})
  function startAccountEdit(a:FinanceAccount){setEditingAccount(a);setEditName(a.name);setEditInstitution(a.institution??"");setEditGradient(a.card_gradient||"mist")}
  function submit(e:FormEvent){e.preventDefault();if(!name.trim()||Number(balance)<0||(type==="credit_card"&&limit&&Number(limit)<=0)||(type==="savings"&&((savingsGoal.trim()&&!targetAmount)||(!savingsGoal.trim()&&targetAmount)||(targetAmount&&Number(targetAmount)<=0)))){toast.error("Check the account details and savings target.");return}create.mutate()}
  const rows=accounts.data?.data??[]
  const assets=useMemo(()=>rows.filter(a=>["bank","cash","savings"].includes(a.account_type)),[rows])
  const debts=useMemo(()=>rows.filter(a=>["credit_card","loan"].includes(a.account_type)),[rows])
  return <Layout title="Accounts & debt" description="Set up your bank accounts, cash, savings, credit cards and loans.">
    {accounts.isError?<ErrorState message={errorMessage(accounts.error)}/>:accounts.isLoading?<Loading rows={2}/>:<BalanceStone assets={assets} debts={debts}/>}
    <Button asChild variant="outline" className="w-full xl:hidden"><a href="#add-account"><Plus className="size-4"/>Add account</a></Button>
    <div className="grid min-w-0 gap-3 sm:gap-4 xl:grid-cols-[minmax(280px,.8fr)_minmax(0,1.5fr)]">
      <div id="add-account" className="order-last min-w-0 scroll-mt-20 xl:order-first"><SectionCard title="Add account" description="Enter the balance as it stands when you start using Finance.">
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5"><Label>Account name</Label><Input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Main bank account" required/></div>
          <div className="space-y-1.5"><Label>Account type</Label><Select value={type} onValueChange={setType}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{accountTypes.map(a=><SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1.5"><Label>Bank / provider</Label><Input value={institution} onChange={e=>setInstitution(e.target.value)} placeholder="Optional"/></div><div className="space-y-2"><Label>Card finish · choose a gradient</Label><CardGradientPicker value={gradient} onChange={setGradient}/></div>
          <div className="space-y-1.5"><Label>{["credit_card","loan"].includes(type)?"Outstanding balance (R)":"Opening balance (R)"}</Label><Input type="number" min="0" step="0.01" value={balance} onChange={e=>setBalance(e.target.value)} required/></div>
          {type==="credit_card"?<div className="space-y-1.5"><Label>Credit limit (R)</Label><Input type="number" min="0.01" step="0.01" value={limit} onChange={e=>setLimit(e.target.value)} placeholder="Optional"/></div>:null}{type==="savings"?<div className="space-y-3 rounded-2xl border border-dashed p-3"><p className="text-sm font-medium">Savings target <span className="text-muted-foreground font-normal">(optional)</span></p><div className="space-y-1.5"><Label>What are you saving for?</Label><Input value={savingsGoal} onChange={e=>setSavingsGoal(e.target.value)} placeholder="e.g. Trip to Japan"/></div><div className="space-y-1.5"><Label>Target amount (R)</Label><Input type="number" min="0.01" step="0.01" value={targetAmount} onChange={e=>setTargetAmount(e.target.value)} placeholder="e.g. 25000"/></div><div className="space-y-1.5"><Label>Target date</Label><Input type="date" value={targetDate} onChange={e=>setTargetDate(e.target.value)}/></div><p className="text-xs text-muted-foreground">Your progress follows this account balance. Record deposits as transactions to build towards your target.</p></div>:null}
          <Button className="w-full" type="submit" disabled={create.isPending}><Plus className="mr-2 size-4"/>Add account</Button>
        </form>
      </SectionCard></div>
      <div className="space-y-3 sm:space-y-4">
        {editingAccount?<SectionCard title={`Edit ${editingAccount.name}`}><form className="space-y-3" onSubmit={e=>{e.preventDefault();if(!editName.trim()){toast.error("Enter an account name.");return}updateAccount.mutate()}}>
          <div className="space-y-1.5"><Label>Account name</Label><Input value={editName} onChange={e=>setEditName(e.target.value)} required/></div>
          <div className="space-y-1.5"><Label>Bank / provider</Label><Input value={editInstitution} onChange={e=>setEditInstitution(e.target.value)}/></div>
          <div className="space-y-2"><Label>Card gradient</Label><CardGradientPicker value={editGradient} onChange={setEditGradient}/></div>
          <div className="flex gap-2"><Button type="submit" disabled={updateAccount.isPending}>Save account</Button><Button type="button" variant="outline" onClick={()=>setEditingAccount(null)}>Cancel</Button></div>
        </form></SectionCard>:null}
        <SectionCard title="Everyday and savings accounts">{accounts.isLoading?<Loading rows={3}/>:assets.length?<Vessels accounts={assets} onEdit={startAccountEdit} onDelete={a=>{if(window.confirm(`Delete ${a.name}? If it has linked transactions or recurring payments, it will be archived to preserve financial history.`))deleteAccount.mutate(a.id)}}/>:<EmptyState title="No asset accounts" description="Add a bank, cash or savings account to begin."/>}</SectionCard>
        <SectionCard title="Credit cards and loans">{accounts.isLoading?<Loading rows={2}/>:debts.length?<Debts accounts={debts} onEdit={startAccountEdit} onDelete={a=>{if(window.confirm(`Delete ${a.name}? If it has linked transactions or recurring payments, it will be archived to preserve financial history.`))deleteAccount.mutate(a.id)}}/>:<EmptyState title="No debt accounts" description="Add your credit cards and loans to track balances."/>}</SectionCard>
      </div>
    </div>
  </Layout>
}
