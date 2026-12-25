import { CreditCard, Landmark, Wallet } from "lucide-react"
import type { FinanceAccount } from "@/types/api"

const money = (v: number | string) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(Number(v))
const percent = (part: number, whole: number) => (whole > 0 ? Math.min(100, Math.max(0, (part / whole) * 100)) : 0)
const total = (rows: FinanceAccount[]) => rows.reduce((sum, a) => sum + Number(a.current_balance), 0)
const tint = (token: string, amount: number) => `color-mix(in oklab, var(${token}) ${amount}%, transparent)`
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
    <section aria-label="Balance summary" className="glass relative isolate overflow-hidden rounded-[2rem_1rem_2rem_1rem] border p-4">
      <span aria-hidden className="pointer-events-none absolute -right-10 -top-16 size-48 rounded-full blur-2xl" style={{ background: tint("--chart-2", 24) }} />
      <div className="relative">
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
      </div>
    </section>
  )
}

/** Everyday and savings money, shown as softly illuminated glass vessels. */
export function Vessels({ accounts }: { accounts: FinanceAccount[] }) {
  const held = total(accounts)
  return (
    <ul className="grid gap-3 min-[420px]:grid-cols-2">
      {accounts.map((a) => {
        const share = percent(Number(a.current_balance), held)
        const Icon = a.account_type === "bank" ? Landmark : Wallet
        const tone = a.account_type === "savings" ? "--chart-2" : a.account_type === "cash" ? "--chart-4" : "--chart-1"
        return (
          <li
            key={a.id}
            className="glass group relative isolate min-w-0 overflow-hidden rounded-[1.4rem_1.4rem_2.6rem_1.2rem] border p-4 text-center shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg"
            style={{
              backgroundImage: `radial-gradient(ellipse at 100% 0%, ${tint(tone, 24)}, transparent 58%), linear-gradient(145deg, ${tint("--card", 96)}, ${tint(tone, 9)})`,
            }}
          >
            <span aria-hidden className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full border border-white/30 opacity-70 transition-transform duration-500 group-hover:scale-110" />
            <span aria-hidden className="pointer-events-none absolute -right-3 -top-5 size-16 rounded-full border border-white/20 opacity-60" />
            <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 rounded-t-[50%_0.75rem] opacity-70" style={{ height: `${12 + share * 0.5}%`, background: `linear-gradient(180deg, ${tint(tone, 12)}, ${tint(tone, 28)})` }} />
            <div className="relative space-y-1.5">
              <span className="mx-auto grid size-10 place-items-center rounded-2xl border border-white/30 bg-white/20 shadow-sm backdrop-blur-md">
                <Icon aria-hidden className="text-primary size-5" />
              </span>
              <p className="truncate pt-1 font-medium">{a.name}</p>
              <p className="text-muted-foreground truncate text-xs capitalize">{provider(a)}</p>
              <p className="font-serif text-2xl tabular-nums tracking-tight">{money(a.current_balance)}</p>
              <p className="text-muted-foreground text-xs">{held > 0 ? `${Math.round(share)}% of what you hold` : "Waiting to be filled"}</p>
              {a.savings_goal && a.target_amount ? (
                <div className="space-y-1.5 pt-2 text-left">
                  <div className="flex items-center justify-between gap-2 text-xs"><span className="truncate font-medium">{a.savings_goal}</span><span className="shrink-0 tabular-nums">{Math.round(percent(Number(a.current_balance), Number(a.target_amount)))}%</span></div>
                  <Meter value={percent(Number(a.current_balance), Number(a.target_amount))} label={`${a.name} savings target progress`} />
                  <p className="text-muted-foreground text-xs tabular-nums">{money(Math.max(0, Number(a.target_amount) - Number(a.current_balance)))} left of {money(a.target_amount)}</p>
                  {a.target_date ? <p className="text-muted-foreground text-[11px]">Target · {new Date(a.target_date + "T12:00:00").toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" })}</p> : null}
                </div>
              ) : null}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function CardFace({ account: a }: { account: FinanceAccount }) {
  const limit = Number(a.credit_limit ?? 0)
  const used = percent(Number(a.current_balance), limit)
  return (
    <li
      className="glass group relative isolate min-w-0 space-y-4 overflow-hidden rounded-[1.5rem_1.1rem_1.7rem_1rem] border p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg md:col-span-2"
      style={{
        backgroundImage: `radial-gradient(ellipse at 100% 0%, ${tint("--chart-2", 30)}, transparent 52%), radial-gradient(ellipse at 0% 100%, ${tint("--chart-4", 18)}, transparent 58%), linear-gradient(135deg, ${tint("--primary", 20)}, ${tint("--chart-2", 9)})`,
      }}
    >
      <span aria-hidden className="pointer-events-none absolute -right-12 -top-20 size-64 rounded-full border border-white/25 opacity-60 transition-transform duration-700 group-hover:rotate-12" />
      <span aria-hidden className="pointer-events-none absolute -right-5 -top-12 size-44 rounded-full border border-white/20 opacity-50" />
      <div className="relative flex justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{a.name}</p>
          <p className="text-muted-foreground truncate text-xs capitalize">{provider(a)}</p>
        </div>
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl border border-white/30 bg-white/20 shadow-sm backdrop-blur-md">
          <CreditCard aria-hidden className="size-5" />
        </span>
      </div>
      <div className="relative">
        <p className="font-serif text-2xl tabular-nums tracking-tight">{money(a.current_balance)} <span className="font-sans text-xs">outstanding</span></p>
        {limit > 0 ? (
          <div className="mt-4 space-y-2">
            <Meter value={used} label={`${a.name} credit used`} />
            <p className="text-muted-foreground text-xs">{Math.round(used)}% used. Available {money(a.available_credit ?? 0)} of {money(limit)}</p>
          </div>
        ) : null}
      </div>
      <p className="relative text-[10px] uppercase tracking-[0.22em] text-muted-foreground/80">Account • Credit</p>
    </li>
  )
}

/** Cards look like cards; loans show how far they have been paid down. */
export function Debts({ accounts }: { accounts: FinanceAccount[] }) {
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {accounts.map((a) => {
        if (a.account_type === "credit_card") return <CardFace key={a.id} account={a} />
        const opening = Number(a.opening_balance)
        const paid = percent(opening - Number(a.current_balance), opening)
        return (
          <li key={a.id} className="glass relative isolate min-w-0 space-y-3 overflow-hidden rounded-[1.6rem_1rem_1.8rem_1rem] border p-4 transition duration-300 hover:-translate-y-1 hover:shadow-lg" style={{ backgroundImage: `radial-gradient(ellipse at 100% 0%, ${tint("--chart-4", 18)}, transparent 60%), linear-gradient(145deg, ${tint("--card", 96)}, ${tint("--chart-4", 7)})` }}>
            <span aria-hidden className="pointer-events-none absolute -right-7 -top-9 size-28 rounded-full border border-white/25" />
            <div className="relative">
              <p className="truncate font-medium">{a.name}</p>
              <p className="text-muted-foreground truncate text-xs capitalize">{provider(a)}</p>
              <p className="mt-3 font-serif text-2xl tabular-nums tracking-tight">{money(a.current_balance)}</p>
              <Meter value={paid} label={`${a.name} repaid`} />
              <p className="text-muted-foreground mt-2 text-xs">{Math.round(paid)}% repaid since you added it</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
