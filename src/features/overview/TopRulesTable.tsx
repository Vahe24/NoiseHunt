import { useId, useState } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
} from '@tanstack/react-table'
import type { SortingState } from '@tanstack/react-table'
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react'
import type { NormalizedAlert, Severity } from '../../types/alert'
import RuleAlertsPanel from './RuleAlertsPanel'
import type { DashboardAnalytics } from '../../core/analytics/dashboardAnalytics'

type RuleSummary = DashboardAnalytics['topRules'][number]

interface TopRulesTableProps {
  data: RuleSummary[]
  filteredAlerts: NormalizedAlert[]
  duplicateGroups: DashboardAnalytics['duplicates']['groups']
}

const severityStyles: Record<Severity, string> = {
  Critical: 'bg-critical/10 text-critical',
  High: 'bg-high/10 text-high',
  Medium: 'bg-medium/10 text-medium',
  Low: 'bg-low/10 text-low',
  Info: 'bg-info/10 text-text-secondary',
  Unknown: 'bg-primary/10 text-primary',
}

const columnHelper = createColumnHelper<RuleSummary>()

const columns = [
  columnHelper.accessor('name', {
    header: 'Rule Name',
    cell: (info) => (
      <span className="font-medium text-text-primary">
        {info.getValue()}
      </span>
    ),
  }),

  columnHelper.accessor('source', {
    header: 'Source',
    cell: (info) => (
      <span className="text-text-secondary">
        {info.getValue()}
      </span>
    ),
  }),

  columnHelper.accessor('severity', {
    header: 'Severity',
    sortingFn: (rowA, rowB) => {
      const order: Severity[] = [
        'Unknown', 'Info', 'Low', 'Medium', 'High', 'Critical',
      ]

      return (
        order.indexOf(rowA.original.severity) -
        order.indexOf(rowB.original.severity)
      )
    },
    cell: (info) => (
      <span
        className={`rounded px-2 py-1 text-xs font-medium ${
          severityStyles[info.getValue()]
        }`}
      >
        {info.getValue()}
      </span>
    ),
  }),

  columnHelper.accessor('alerts', {
    header: 'Alerts',
    cell: (info) => (
      <span className="font-mono">
        {info.getValue().toLocaleString('en-US')}
      </span>
    ),
  }),

  columnHelper.accessor('duplicates', {
    header: 'Duplicates',
    cell: (info) => (
      <span className="font-mono text-primary">
        {info.getValue().toLocaleString('en-US')}
      </span>
    ),
  }),

  columnHelper.accessor(
    (row) =>
      row.alerts > 0
        ? (row.duplicates / row.alerts) * 100
        : 0,
    {
      id: 'duplicateRate',
      header: 'Duplicate %',
      cell: (info) => {
        const rate = info.getValue()

        return (
          <div className="flex min-w-28 items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
              <div
                className="h-full rounded-full bg-primary"
                style={{
                  width: `${Math.min(100, Math.max(0, rate))}%`,
                }}
              />
            </div>

            <span className="w-14 text-right font-mono text-xs">
              {rate.toFixed(1)}%
            </span>
          </div>
        )
      },
    },
  ),
]

export default function TopRulesTable({
  data,
  filteredAlerts,
  duplicateGroups,
}: TopRulesTableProps) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'alerts', desc: true },
  ])

  const panelId = useId()
  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(null)
  const selectedRule = data.find((rule) => rule.id === selectedRuleId)

  // TanStack Table v8 uses mutable table state; do not compiler-memoize this API.
  // eslint-disable-next-line react-hooks/incompatible-library -- Known TanStack Table v8 compatibility limitation.
  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  return (
    <>
      <section className="min-w-0 overflow-hidden rounded-md border border-border bg-surface">
        <div className="border-b border-border p-5">
          <h2 className="text-base font-semibold">
            Top Alert Rules
          </h2>

          <p className="mt-1 text-xs text-text-secondary">
            Identify rules generating the highest alert volume and potential duplicates. Select a rule name to inspect its alerts.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-sidebar">
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => (
                    <th
                      key={header.id}
                      className="whitespace-nowrap px-5 py-3 text-xs font-medium text-text-secondary"
                    >
                      {header.isPlaceholder ? null : (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="flex items-center gap-2 hover:text-text-primary"
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}

                          {header.column.getIsSorted() === 'asc' ? (
                            <ArrowUp size={13} />
                          ) : header.column.getIsSorted() === 'desc' ? (
                            <ArrowDown size={13} />
                          ) : (
                            <ArrowUpDown size={13} />
                          )}
                        </button>
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>

            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-t border-border transition-colors hover:bg-surface-hover"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className="whitespace-nowrap px-5 py-3"
                    >
                      {cell.column.id === 'name' ? (
                        <button
                          type="button"
                          aria-expanded={selectedRule?.id === row.original.id}
                          aria-controls={selectedRule?.id === row.original.id ? panelId : undefined}
                          onClick={() => setSelectedRuleId(selectedRule?.id === row.original.id
                            ? null
                            : row.original.id)}
                          className="cursor-pointer text-left font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          {row.original.name}
                        </button>
                      ) : flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </td>
                  ))}
                </tr>
              ))}

              {data.length === 0 && (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="p-8 text-center text-text-secondary"
                  >
                    No alert rules available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-border px-5 py-3 text-xs text-text-secondary">
          Showing {table.getRowModel().rows.length} rules
        </div>
      </section>
      {selectedRule && (
        <RuleAlertsPanel
          key={selectedRule.id}
          id={panelId}
          rule={selectedRule}
          filteredAlerts={filteredAlerts}
          duplicateGroups={duplicateGroups}
          onClose={() => setSelectedRuleId(null)}
        />
      )}
    </>
  )
}
