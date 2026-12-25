import { CreditCard, Landmark, Wallet } from "lucide-react"
import type { FinanceAccount } from "@/types/api"

const money = (v: number | string) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(Number(v))
const percent = (part: number, whole: number) => (whole > 0 ? Math.min(100, Math.max(0, (part / whole) * 100)) : 0)
const total = (rows: FinanceAccount[]) => rows.reduce((sum, a) => sum + Number(a.current_balance), 0)
const tint = (token: string, amount: number) => `color-mix(in oklab, var(${token}) ${amount}%, var(--card))`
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

/** Everyday and savings money, shown as ceramic vessels. */
export function Vessels({ accounts }: { accounts: FinanceAccount[] }) {
  const held = total(accounts)
  return (
    <ul className="grid gap-3 min-[420px]:grid-cols-2">
      {accounts.map((a) => {
        const share = percent(Number(a.current_balance), held)
        const Icon = a.account_type === "bank" ? Landmark : Wallet
        return (
          <li key={a.id} className="relative min-w-0 overflow-hidden rounded-[1rem_1rem_2.5rem_2.5rem] border p-4 text-center">
            <span aria-hidden className="absolute inset-x-0 bottom-0 rounded-t-[50%_0.75rem]" style={{ height: `${12 + share * 0.5}%`, background: tint("--chart-3", 22) }} />
            <div className="relative space-y-1">
              <Icon aria-hidden className="text-primary mx-auto size-5" />
              <p className="truncate font-medium">{a.name}</p>
              <p className="text-muted-foreground truncate text-xs capitalize">{provider(a)}</p>
              <p className="font-serif text-xl tabular-nums">{money(a.current_balance)}</p>
              <p className="text-muted-foreground text-xs">{held > 0 ? `${Math.round(share)}% of what you hold` : "Waiting to be filled"}</p>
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
    <li className="space-y-3 rounded-2xl border p-4 md:col-span-2" style={{ background: `linear-gradient(135deg, ${tint("--primary", 30)}, ${tint("--chart-2", 12)})` }}>
      <div className="flex justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-medium">{a.name}</p>
          <p className="truncate text-xs capitalize">{provider(a)}</p>
        </div>
        <CreditCard aria-hidden className="size-5 shrink-0" />
      </div>
      <p className="font-serif text-2xl tabular-nums">{money(a.current_balance)} <span className="font-sans text-xs">outstanding</span></p>
      {limit > 0 ? (
        <>
          <Meter value={used} label={`${a.name} credit used`} />
          <p className="text-xs">{Math.round(used)}% used. Available {money(a.available_credit ?? 0)} of {money(limit)}</p>
        </>
      ) : null}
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
          <li key={a.id} className="min-w-0 space-y-2 rounded-[1.75rem_1rem] border p-4">
            <p className="truncate font-medium">{a.name}</p>
            <p className="text-muted-foreground truncate text-xs capitalize">{provider(a)}</p>
            <p className="font-serif text-xl tabular-nums">{money(a.current_balance)}</p>
            <Meter value={paid} label={`${a.name} repaid`} />
            <p className="text-muted-foreground text-xs">{Math.round(paid)}% repaid since you added it</p>
          </li>
        )
      })}
    </ul>
  )
}
