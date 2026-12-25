import { CreditCard, Landmark, Wallet, Pencil, Trash2 } from "lucide-react"
import type { FinanceAccount } from "@/types/api"

const money = (v: number | string) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(Number(v))
const percent = (part: number, whole: number) => (whole > 0 ? Math.min(100, Math.max(0, (part / whole) * 100)) : 0)
const provider = (a: FinanceAccount) => a.institution || a.account_type.replace("_", " ")

export const CARD_GRADIENTS = [
  { id: "mist", name: "Silver mist", css: "linear-gradient(135deg,#e8edf0 0%,#c8d2d7 52%,#f7f8f7 100%)" },
  { id: "sage", name: "Soft sage", css: "linear-gradient(135deg,#e4ece3 0%,#b8cdb9 55%,#f5f2e8 100%)" },
  { id: "moss", name: "Moss stone", css: "linear-gradient(135deg,#dce5d7 0%,#9eaf9b 55%,#e8e3d5 100%)" },
  { id: "olive", name: "Olive glass", css: "linear-gradient(135deg,#e8e6cf 0%,#c2c39a 55%,#f4f0df 100%)" },
  { id: "sand", name: "Warm sand", css: "linear-gradient(135deg,#f1e8d9 0%,#d8c4a8 55%,#faf5eb 100%)" },
  { id: "clay", name: "Soft clay", css: "linear-gradient(135deg,#f0dfd5 0%,#d5ad9b 55%,#f8eee6 100%)" },
  { id: "terracotta", name: "Terracotta", css: "linear-gradient(135deg,#efd9cc 0%,#c88e75 55%,#f7e9df 100%)" },
  { id: "rose", name: "Dusty rose", css: "linear-gradient(135deg,#f1e2e2 0%,#d5b2b4 55%,#faf1ef 100%)" },
  { id: "mauve", name: "Muted mauve", css: "linear-gradient(135deg,#e9e0eb 0%,#bfaec6 55%,#f4edf3 100%)" },
  { id: "lilac", name: "Pale lilac", css: "linear-gradient(135deg,#e8e8f2 0%,#c0bfd9 55%,#f7f5fa 100%)" },
  { id: "blue", name: "Blue haze", css: "linear-gradient(135deg,#e0eaf0 0%,#a9c2d2 55%,#f1f6f8 100%)" },
  { id: "ocean", name: "Quiet ocean", css: "linear-gradient(135deg,#dce9e8 0%,#9dbfbe 55%,#f0f5f1 100%)" },
  { id: "teal", name: "Sea glass", css: "linear-gradient(135deg,#dcece8 0%,#a4c9c0 55%,#f4f6ee 100%)" },
  { id: "amber", name: "Muted amber", css: "linear-gradient(135deg,#f2e8d2 0%,#d7bd83 55%,#faf2df 100%)" },
  { id: "honey", name: "Honey stone", css: "linear-gradient(135deg,#f3e8c9 0%,#d6c08f 55%,#fbf5e7 100%)" },
  { id: "charcoal", name: "Charcoal pearl", css: "linear-gradient(135deg,#dfe1df 0%,#a7aeac 55%,#f0f1ee 100%)" },
  { id: "graphite", name: "Graphite glass", css: "linear-gradient(135deg,#d9dddf 0%,#9ca6ad 55%,#edf0f1 100%)" },
  { id: "plum", name: "Smoky plum", css: "linear-gradient(135deg,#e9e0e7 0%,#c1a9b9 55%,#f7eff3 100%)" },
  { id: "cocoa", name: "Cocoa cream", css: "linear-gradient(135deg,#eee2d5 0%,#c4aa94 55%,#f8f1e8 100%)" },
  { id: "forest", name: "Forest glass", css: "linear-gradient(135deg,#dce8df 0%,#9db7a6 55%,#eff3e9 100%)" },
] as const

export function CardGradientPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <div className="grid grid-cols-5 gap-2" role="group" aria-label="Choose card gradient">
    {CARD_GRADIENTS.map((gradient) => <button key={gradient.id} type="button" aria-label={gradient.name} title={gradient.name}
      aria-pressed={value === gradient.id} onClick={() => onChange(gradient.id)}
      className={`relative h-10 rounded-xl border shadow-sm transition hover:-translate-y-0.5 ${value === gradient.id ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : "border-white/60"}`}
      style={{ backgroundImage: gradient.css }}><span className="absolute inset-x-1 top-1 h-3 rounded-full bg-white/35 blur-[1px]" /></button>)}
  </div>
}

function Meter({ value, label }: { value: number; label: string }) {
  return <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-foreground/10"><div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} /></div>
}

export function BalanceStone({ assets, debts }: { assets: FinanceAccount[]; debts: FinanceAccount[] }) {
  const held = assets.reduce((sum, a) => sum + Number(a.current_balance), 0)
  const owed = debts.reduce((sum, a) => sum + Number(a.current_balance), 0)
  const fmt = (v: number) => money(v)
  return <section aria-label="Balance summary" className="glossy relative rounded-[2rem_1rem_2rem_1rem] p-4">
    <p className="text-xs text-muted-foreground">Net position</p><p className="display-text text-3xl tabular-nums">{fmt(held - owed)}</p>
    <div aria-hidden className="my-3 flex h-2.5 gap-1"><span className="rounded-full bg-[var(--success)]" style={{ flexGrow: Math.max(held, 0), minWidth: ".75rem" }} /><span className="rounded-full bg-primary" style={{ flexGrow: Math.max(owed, 0), minWidth: ".75rem" }} /></div>
    <div className="flex flex-wrap justify-between gap-2 text-sm"><p><span className="text-muted-foreground">Held in {assets.length} </span><strong>{fmt(held)}</strong></p><p><span className="text-muted-foreground">Owed on {debts.length} </span><strong>{fmt(owed)}</strong></p></div>
  </section>
}

function AccountGlass({ account: a, debt = false, onEdit, onDelete }: { account: FinanceAccount; debt?: boolean; onEdit?: (account: FinanceAccount) => void; onDelete?: (account: FinanceAccount) => void }) {
  const limit = Number(a.credit_limit ?? 0)
  const used = limit > 0 ? Math.min(100, Math.max(0, Number(a.current_balance) / limit * 100)) : 0
  const paid = Number(a.opening_balance) > 0 ? Math.min(100, Math.max(0, (Number(a.opening_balance) - Number(a.current_balance)) / Number(a.opening_balance) * 100)) : 0
  const isDebt = debt || ["credit_card", "loan"].includes(a.account_type)
  const Icon = isDebt ? CreditCard : a.account_type === "bank" ? Landmark : Wallet
  const gradient = CARD_GRADIENTS.find((g) => g.id === a.card_gradient) ?? CARD_GRADIENTS[0]
  return <article className="glossy relative min-w-0 rounded-[1.5rem_1rem_1.8rem_1rem] p-4 text-foreground shadow-sm" style={{ backgroundImage: `${gradient.css}, linear-gradient(155deg,rgba(255,255,255,.35),transparent 55%)` }}>
    <div className="relative flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-2xl border border-white/50 bg-white/30 shadow-sm backdrop-blur-md"><Icon className="size-5 text-slate-700" aria-hidden /></span><div className="min-w-0 flex-1"><p className="truncate font-semibold text-slate-800">{a.name}</p><p className="truncate text-xs capitalize text-slate-600">{provider(a)}</p></div><span className="shrink-0 rounded-full border border-white/50 bg-white/30 px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-slate-700">{a.account_type.replace("_", " ")}</span></div>
    <div className="relative mt-3"><p className="display-text text-2xl tabular-nums tracking-tight text-slate-900">{money(a.current_balance)}</p>
      {isDebt && a.account_type === "credit_card" && limit > 0 ? <div className="mt-2 space-y-1"><Meter value={used} label={`${a.name} credit used`} /><p className="text-xs text-slate-600">{Math.round(used)}% used · Available {money(a.available_credit ?? 0)}</p></div> : null}
      {isDebt && a.account_type === "loan" ? <div className="mt-2 space-y-1"><Meter value={paid} label={`${a.name} repaid`} /><p className="text-xs text-slate-600">{Math.round(paid)}% repaid since added</p></div> : null}
      {!isDebt && a.savings_goal && a.target_amount ? <div className="mt-2 space-y-1.5"><div className="flex justify-between gap-2 text-xs text-slate-700"><span className="truncate font-medium">{a.savings_goal}</span><span className="tabular-nums">{Math.round(Math.min(100, Number(a.current_balance) / Number(a.target_amount) * 100))}%</span></div><Meter value={Math.min(100, Number(a.current_balance) / Number(a.target_amount) * 100)} label={`${a.name} savings target progress`} /><p className="text-xs text-slate-600 tabular-nums">{money(Math.max(0, Number(a.target_amount) - Number(a.current_balance)))} remaining</p></div> : null}
      {!isDebt && a.target_date ? <p className="mt-1 text-[11px] text-slate-600">Target date · {new Date(a.target_date + "T12:00:00").toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" })}</p> : null}
    </div>
    {(onEdit || onDelete) ? <div className="relative mt-3 flex justify-end gap-2 border-t border-white/40 pt-2"><button type="button" onClick={() => onEdit?.(a)} className="inline-flex items-center gap-1 rounded-full border border-white/50 bg-white/30 px-3 py-1.5 text-xs text-slate-700"><Pencil className="size-3" />Edit</button><button type="button" onClick={() => onDelete?.(a)} className="inline-flex items-center gap-1 rounded-full border border-white/50 bg-white/30 px-3 py-1.5 text-xs text-red-700"><Trash2 className="size-3" />Delete</button></div> : null}
  </article>
}

function CardStack({ accounts, debt = false, onEdit, onDelete }: { accounts: FinanceAccount[]; debt?: boolean; onEdit?: (account: FinanceAccount) => void; onDelete?: (account: FinanceAccount) => void }) {
  if (!accounts.length) return null
  return <div className="max-h-[390px] space-y-2 overflow-y-auto overscroll-contain rounded-2xl p-1 pr-2" aria-label={debt ? "Credit cards and loans" : "All finance accounts"}>
    {accounts.map((account) => <AccountGlass key={account.id} account={account} debt={debt} onEdit={onEdit} onDelete={onDelete} />)}
  </div>
}
export function Vessels({ accounts, onEdit, onDelete }: { accounts: FinanceAccount[]; onEdit?: (account: FinanceAccount) => void; onDelete?: (account: FinanceAccount) => void }) { return <CardStack accounts={accounts} onEdit={onEdit} onDelete={onDelete} /> }
export function Debts({ accounts, onEdit, onDelete }: { accounts: FinanceAccount[]; onEdit?: (account: FinanceAccount) => void; onDelete?: (account: FinanceAccount) => void }) { return <CardStack accounts={accounts} debt onEdit={onEdit} onDelete={onDelete} /> }
