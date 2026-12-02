import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import {
  ErrorState,
  Loading,
  PageHeader,
  SectionCard,
  StatCard,
} from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import api, { errorMessage } from "@/lib/api"
import { daysAgo, formatPercent, today } from "@/lib/format"
import type { ProgressReport } from "@/types/api"

export function ProgressPage() {
  const [start, setStart] = useState(daysAgo(27))
  const [end, setEnd] = useState(today())

  const report = useQuery({
    queryKey: ["progress", start, end],
    queryFn: async () =>
      (
        await api.get<ProgressReport>("/analytics/progress", {
          params: { start, end },
        })
      ).data,
  })

  const chartData =
    report.data?.habit_trend.map((point) => ({
      week: point.period_start.slice(5),
      adherence: point.adherence_percent,
      completed: point.completed,
      expected: point.expected,
    })) ?? []

  return (
    <>
      <PageHeader
        title="Progress intelligence"
        description="Activity is not development. These indicators separate what you did from what changed."
      />

      <SectionCard title="Period" description="Compare a window with your own baseline.">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="start">Start</Label>
            <Input
              id="start"
              type="date"
              value={start}
              onChange={(event) => setStart(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="end">End</Label>
            <Input
              id="end"
              type="date"
              value={end}
              onChange={(event) => setEnd(event.target.value)}
            />
          </div>
          <Button variant="outline" onClick={() => report.refetch()}>
            Refresh
          </Button>
        </div>
      </SectionCard>

      {report.isLoading ? <Loading rows={4} /> : null}
      {report.error ? <ErrorState message={errorMessage(report.error)} /> : null}

      {report.data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Active goals" value={report.data.goals_active} />
            <StatCard label="Goals completed" value={report.data.goals_completed} />
            <StatCard label="Journal entries" value={report.data.journal_entries} />
            <StatCard
              label="Recommendations"
              value={`${report.data.recommendations_accepted} accepted`}
              hint={`${report.data.recommendations_evaluated} evaluated`}
            />
          </div>

          <SectionCard
            title="Habit consistency"
            description="Completed occurrences as a share of scheduled occurrences per week."
          >
            {chartData.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                No habit data in this period.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.1} />
                    <XAxis dataKey="week" fontSize={12} tickLine={false} />
                    <YAxis
                      domain={[0, 100]}
                      fontSize={12}
                      tickLine={false}
                      width={32}
                    />
                    <Tooltip
                      formatter={(value: number) => [`${value}%`, "Adherence"]}
                      contentStyle={{
                        background: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="adherence" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </SectionCard>

          <SectionCard
            title="Dimension movement"
            description="Latest assessment against the previous one."
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-muted-foreground border-b text-left text-xs uppercase tracking-wide">
                    <th className="py-2 pr-3 font-medium">Dimension</th>
                    <th className="py-2 pr-3 font-medium">Latest</th>
                    <th className="py-2 pr-3 font-medium">Previous</th>
                    <th className="py-2 pr-3 font-medium">Change</th>
                    <th className="py-2 font-medium">7-day consistency</th>
                  </tr>
                </thead>
                <tbody>
                  {report.data.dimension_changes.map((dimension) => (
                    <tr key={dimension.dimension_id} className="border-b last:border-0">
                      <td className="py-2 pr-3">
                        <span className="text-muted-foreground mr-2 font-mono text-xs">
                          {dimension.code}
                        </span>
                        {dimension.name}
                      </td>
                      <td className="py-2 pr-3 tabular-nums">
                        {dimension.latest_score ?? "—"}
                      </td>
                      <td className="py-2 pr-3 tabular-nums">
                        {dimension.previous_score ?? "—"}
                      </td>
                      <td className="py-2 pr-3 tabular-nums">
                        {dimension.delta === null
                          ? "—"
                          : `${dimension.delta > 0 ? "+" : ""}${dimension.delta}`}
                      </td>
                      <td className="py-2 tabular-nums">
                        {formatPercent(dimension.adherence_7d)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </>
      ) : null}
    </>
  )
}
