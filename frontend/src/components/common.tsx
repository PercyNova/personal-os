import type { ReactNode } from "react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2.5 border-b border-border/70 pb-4 sm:gap-3 sm:pb-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-1.5">
        <p className="text-primary text-[10px] font-semibold uppercase tracking-[0.2em]">Personal growth workspace</p>
        <h1 className="text-[1.65rem] font-semibold tracking-tight sm:text-[1.8rem]">{title}</h1>
        {description ? (
          <p className="text-muted-foreground max-w-2xl text-xs leading-relaxed sm:text-sm">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2 sm:justify-end">{actions}</div> : null}
    </div>
  )
}

export function SectionCard({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string
  description?: string
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <Card className={cn("overflow-hidden rounded-2xl border-border/80 bg-card/90", className)}>
      <CardHeader className="px-4 pb-3 pt-4 sm:px-6 sm:pb-4 sm:pt-6">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold tracking-tight">{title}</CardTitle>
            {description ? <CardDescription className="leading-relaxed">{description}</CardDescription> : null}
          </div>
          {actions}
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 sm:px-6 sm:pb-6">{children}</CardContent>
    </Card>
  )
}

export function StatCard({
  label,
  value,
  hint,
  progress,
}: {
  label: string
  value: ReactNode
  hint?: string
  progress?: number
}) {
  return (
    <Card className="stat-card overflow-hidden rounded-2xl border-border/80 bg-card/90">
      <CardContent className="space-y-1.5 px-3 pb-3 pt-3 sm:space-y-2.5 sm:px-6 sm:pb-6 sm:pt-5">
        <p className="text-muted-foreground text-[9px] font-semibold uppercase tracking-[0.12em] sm:text-[10px] sm:tracking-[0.16em]">
          {label}
        </p>
        <p className="break-words text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</p>
        {progress !== undefined ? <Progress value={progress} className="h-1.5" /> : null}
        {hint ? <p className="text-muted-foreground text-[11px] leading-snug sm:text-xs sm:leading-relaxed">{hint}</p> : null}
      </CardContent>
    </Card>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/25 bg-primary/[0.035] p-10 text-center">
      <p className="font-medium">{title}</p>
      <p className="text-muted-foreground max-w-sm text-sm">{description}</p>
      {action}
    </div>
  )
}

export function Loading({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-label="Loading">
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-16 w-full" />
      ))}
    </div>
  )
}

export function ErrorState({
  message,
  retry,
}: {
  message: string
  retry?: () => void
}) {
  return (
    <div className="border-destructive/40 bg-destructive/5 rounded-xl border p-4">
      <p className="text-sm">{message}</p>
      {retry ? (
        <button className="mt-2 text-sm underline" onClick={retry} type="button">
          Try again
        </button>
      ) : null}
    </div>
  )
}

const STATUS_VARIANTS: Record<string, string> = {
  active: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  completed: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  confirmed: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  accepted: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  proposed: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  in_progress: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  planned: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  draft: "border-muted-foreground/30 bg-muted text-muted-foreground",
  paused: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  deferred: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  skipped: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  rejected: "border-destructive/30 bg-destructive/10 text-destructive",
  cancelled: "border-muted-foreground/30 bg-muted text-muted-foreground",
  superseded: "border-muted-foreground/30 bg-muted text-muted-foreground",
}

export function StatusBadge({
  status,
  className,
}: {
  status: string
  className?: string
}) {
  const variant = STATUS_VARIANTS[status] ?? "border-border bg-muted text-muted-foreground"
  return (
    <Badge
      variant="outline"
      className={cn("font-medium capitalize", variant, className)}
    >
      {status.replaceAll("_", " ")}
    </Badge>
  )
}

export function ScoreValue({ score }: { score: number | null | undefined }) {
  if (score === null || score === undefined) {
    return <span className="text-muted-foreground text-sm">Not assessed</span>
  }
  return <span className="text-2xl font-semibold tabular-nums">{score}</span>
}
