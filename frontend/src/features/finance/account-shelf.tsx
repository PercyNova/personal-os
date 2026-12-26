import { CreditCard, Landmark, Wallet, Pencil, Trash2 } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { SavingsDialog } from "@/features/finance/savings-dialog"
import type { FinanceAccount } from "@/types/api"

const money = (v: number | string) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(Number(v))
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

const percent = (part: number, whole: number) => (whole > 0 ? Math.min(100, Math.max(0, (part / whole) * 100)) : 0)
const total = (rows: FinanceAccount[]) => rows.reduce((sum, a) => sum + Number(a.current_balance), 0)
/* The gradients are pale, so card text stays dark in both light and dark mode. */
const gradientCss = (id: string) => (CARD_GRADIENTS.find((g) => g.id === id) ?? CARD_GRADIENTS[0]).css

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
  const held = total(assets), owed = total(debts)
  return (
    <section aria-label="Balance summary" className="glass rounded-[2rem_1rem_2rem_1rem] border p-4">
      <p className="text-muted-foreground text-xs">Net position</p>
      <p className="font-serif text-3xl tabular-nums">{money(held - owed)}</p>
      <div aria-hidden className="my-3 flex h-3 gap-1">
        <span className="rounded-full bg-[var(--success)]" style={{ flexGrow: Math.max(held, 0), minWidth: "0.75rem" }} />
        <span className="bg-primary rounded-full" style={{ flexGrow: Math.max(owed, 0), minWidth: "0.75rem" }} />
      </div>
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <p><span className="text-muted-foreground">Held in {assets.length} </span><strong className="tabular-nums">{money(held)}</strong></p>
        <p><span className="text-muted-foreground">Owed on {debts.length} </span><strong className="tabular-nums">{money(owed)}</strong></p>
      </div>
    </section>
  )
}

function Progress({ account: a }: { account: FinanceAccount }) {
  const balance = Number(a.current_balance)
  if (a.account_type === "credit_card") {
    const limit = Number(a.credit_limit ?? 0)
    if (!limit) return null
    return <><Meter value={percent(balance, limit)} label={`${a.name} credit used`} /><p className="text-xs">{Math.round(percent(balance, limit))}% used. Available {money(a.available_credit ?? 0)} of {money(limit)}</p></>
  }
  if (a.account_type === "loan") {
    const opening = Number(a.opening_balance)
    const paid = percent(opening - balance, opening)
    return (
      <>
        <div role="progressbar" aria-label={`${a.name} repaid`} aria-valuenow={Math.round(paid)} aria-valuemin={0} aria-valuemax={100} className="flex items-end gap-1">
          {Array.from({ length: 10 }, (_, i) => <span key={i} className={`h-3 flex-1 rounded-[50%] border border-black/20 ${paid >= (i + 1) * 10 ? "bg-stone-700" : "bg-white/50"}`} style={{ marginBottom: i % 3 }} />)}
        </div>
        <p className="text-xs">{Math.round(paid)}% repaid. {money(balance)} still to go.</p>
      </>
    )
  }
  const target = Number(a.target_amount ?? 0)
  if (!target) return null
  return <><Meter value={percent(balance, target)} label={`${a.name} savings target`} /><p className="text-xs">{a.savings_goal || "Goal"}: {Math.round(percent(balance, target))}% of {money(target)}{a.target_date ? ` by ${new Date(a.target_date).toLocaleDateString("en-ZA")}` : ""}</p></>
}

/** One container: scroll the stacked card edges, pick one, see it in full. */
export function Vessels({ accounts, onEdit, onDelete }: { accounts: FinanceAccount[]; onEdit: (a: FinanceAccount) => void; onDelete: (a: FinanceAccount) => void }) {
  const [id, setId] = useState<string>()
  const chosen = accounts.find((a) => a.id === id) ?? accounts[0]
  if (!chosen) return null
  const Icon = chosen.account_type === "credit_card" ? CreditCard : chosen.account_type === "bank" ? Landmark : Wallet
  return (
    <div className="space-y-3">
      <ul aria-label="Choose a card" className="isolate max-h-44 max-w-md overflow-y-auto p-1">
        {accounts.map((a) => (
          <li key={a.id} className="[&+li]:-mt-2">
            <button type="button" aria-pressed={a.id === chosen.id} onClick={() => setId(a.id)} className="aria-pressed:ring-primary relative flex min-h-13 w-full items-center justify-between gap-2 rounded-2xl border px-4 pb-2 text-left text-sm text-stone-900 aria-pressed:z-10 aria-pressed:ring-2" style={{ background: gradientCss(a.card_gradient) }}>
              <span className="truncate pt-2">{a.name}</span>
              <span className="shrink-0 pt-2 tabular-nums">{money(a.current_balance)}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="relative flex min-h-52 max-w-md flex-col gap-2 overflow-hidden rounded-3xl border p-5 text-stone-900 shadow-lg" style={{ background: `linear-gradient(180deg, rgb(255 255 255 / 0.45), transparent 48%), ${gradientCss(chosen.card_gradient)}` }}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-serif text-lg">{chosen.name}</p>
            <p className="truncate text-xs tracking-widest uppercase">{provider(chosen)}</p>
          </div>
          <Icon aria-hidden className="size-6 shrink-0" />
        </div>
        <p className="mt-auto font-serif text-2xl tabular-nums">{money(chosen.current_balance)}</p>
        <Progress account={chosen} />
        <div className="flex flex-wrap gap-2">
          {chosen.account_type === "savings" ? <SavingsDialog key={chosen.id} account={chosen} sources={accounts.filter((a) => !["credit_card", "loan"].includes(a.account_type))} /> : null}
          <Button size="sm" variant="secondary" onClick={() => onEdit(chosen)}><Pencil className="size-4" />Edit</Button>
          <Button size="sm" variant="secondary" onClick={() => onDelete(chosen)}><Trash2 className="size-4" />Delete</Button>
        </div>
      </div>
    </div>
  )
}
