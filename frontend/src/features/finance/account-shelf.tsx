import { CreditCard, Landmark, Wallet } from "lucide-react"
import type { ReactNode } from "react"
import { SavingsDialog } from "@/features/finance/savings-dialog"
import type { FinanceAccount } from "@/types/api"

const money = (v: number | string) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(Number(v))
const percent = (part: number, whole: number) => (whole > 0 ? Math.min(100, Math.max(0, (part / whole) * 100)) : 0)
const total = (rows: FinanceAccount[]) => rows.reduce((sum, a) => sum + Number(a.current_balance), 0)
const provider = (a: FinanceAccount) => a.institution || a.account_type.replace("_", " ")

function Meter({ value, label }: { value: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} className="bg-foreground/10 h-1.5 overflow-hidden rounded-full">
      <div className="bg-primary h-full rounded-full" style={{ width: `${value}%` }} />
    </div>
  )
}

/** Held, owed and net, weighed against each other. */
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

/** A glass bank card over a soft pool of colour; the next card rests on its foot. */
function GlassCard({ account: a, hue, children }: { account: FinanceAccount; hue: string; children: ReactNode }) {
  const Icon = a.account_type === "credit_card" ? CreditCard : a.account_type === "bank" ? Landmark : Wallet
  return (
    <li className="group relative max-w-md pb-6 last:pb-0 [&+li]:-mt-3">
      <span aria-hidden className="absolute inset-x-6 -top-1 h-24 rotate-[-4deg] rounded-3xl opacity-80 transition-transform motion-safe:group-hover:rotate-[-8deg]" style={{ background: `linear-gradient(120deg, var(${hue}), var(--chart-2))` }} />
      <div
        className="relative mt-3 flex min-h-52 flex-col gap-2 overflow-hidden rounded-3xl border p-5 backdrop-blur-xl backdrop-saturate-150 transition-transform motion-safe:group-hover:-translate-y-1"
        style={{
          background: `linear-gradient(135deg, color-mix(in oklab, var(--card) 80%, transparent), color-mix(in oklab, var(${hue}) 30%, color-mix(in oklab, var(--card) 70%, transparent)))`,
          boxShadow: "inset 0 1px 0 color-mix(in oklab, white 40%, transparent), 0 18px 30px -20px color-mix(in oklab, black 60%, transparent)",
        }}
      >
        <span aria-hidden className="pointer-events-none absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 motion-safe:group-hover:translate-x-full" />
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-serif text-lg">{a.name}</p>
            <p className="truncate text-xs tracking-widest uppercase">{provider(a)}</p>
          </div>
          <Icon aria-hidden className="size-6 shrink-0" />
        </div>
        <span aria-hidden className="h-7 w-10 rounded-md border" style={{ background: "linear-gradient(135deg, oklch(0.88 0.09 85), oklch(0.68 0.1 75))" }} />
        <p className="mt-auto font-serif text-2xl tabular-nums">{money(a.current_balance)}</p>
        {children}
      </div>
    </li>
  )
}

export function Vessels({ accounts }: { accounts: FinanceAccount[] }) {
  const held = total(accounts)
  return (
    <ul className="isolate">
      {accounts.map((a, index) => {
        const plan = a.savings_plan
        const target = Number(plan?.target ?? 0)
        return (
          <GlassCard key={a.id} account={a} hue={index % 2 ? "--chart-5" : "--chart-3"}>
            {target > 0 ? (
              <>
                <Meter value={percent(Number(a.current_balance), target)} label={`${a.name} savings goal`} />
                <p className="text-xs">{plan?.label || "Goal"}: {Math.round(percent(Number(a.current_balance), target))}% of {money(target)}</p>
              </>
            ) : (
              <p className="text-xs">{held > 0 ? `${Math.round(percent(Number(a.current_balance), held))}% of what you hold` : "Waiting to be filled"}</p>
            )}
            {a.account_type === "savings" ? <SavingsDialog account={a} sources={accounts} /> : null}
          </GlassCard>
        )
      })}
    </ul>
  )
}

/** Ten stepping stones from the first payment to freedom. */
function Stones({ account: a }: { account: FinanceAccount }) {
  const opening = Number(a.opening_balance)
  const owed = Math.max(Number(a.current_balance), 0)
  const paid = percent(opening - owed, opening)
  return (
    <>
      <div role="progressbar" aria-label={`${a.name} repaid`} aria-valuenow={Math.round(paid)} aria-valuemin={0} aria-valuemax={100} className="flex items-end gap-1">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={`h-3 flex-1 rounded-[50%] border border-current/30 ${paid >= (i + 1) * 10 ? "bg-primary" : "bg-foreground/10"}`} style={{ marginBottom: i % 3 }} />
        ))}
      </div>
      <p className="text-xs">{Math.round(paid)}% repaid. {money(owed)} still to go{opening > 0 ? ` of ${money(opening)}` : ""}.</p>
    </>
  )
}

export function Debts({ accounts }: { accounts: FinanceAccount[] }) {
  return (
    <ul className="isolate">
      {accounts.map((a) => {
        const card = a.account_type === "credit_card"
        const limit = Number(a.credit_limit ?? 0)
        const used = percent(Number(a.current_balance), limit)
        return (
          <GlassCard key={a.id} account={a} hue={card ? "--primary" : "--chart-4"}>
            {!card ? <Stones account={a} /> : limit > 0 ? (
              <>
                <Meter value={used} label={`${a.name} credit used`} />
                <p className="text-xs">{Math.round(used)}% used. Available {money(a.available_credit ?? 0)} of {money(limit)}</p>
              </>
            ) : null}
          </GlassCard>
        )
      })}
    </ul>
  )
}
