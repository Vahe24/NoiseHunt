import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { NormalizedAlert, Severity } from '../../types/alert'
import { getRuleAlerts } from '../../core/analytics/ruleAlertDetails'
import type { RuleAlertIdentity } from '../../core/analytics/ruleAlertDetails'
import {
  indexDuplicateMembership,
  getRuleDuplicateSummary,
  filterRuleDuplicateAlerts,
} from '../../core/analytics/duplicateDrilldown'
import { explainDuplicateGroup } from '../../core/analytics/duplicateExplanation'
import type { ExplainableGroup } from '../../core/analytics/duplicateExplanation'
import DuplicateExplanation from './DuplicateExplanation'
import AlertEventDetails from './AlertEventDetails'
import GroupProtectionDetails from './GroupProtectionDetails'
import RuleMetadataDetails from './RuleMetadataDetails'
import { getRuleMetadata } from '../../core/analytics/ruleMetadata'
import { filterProtectedAlerts, getGroupProtectionDetails } from '../../core/analytics/protectedAlerts'

interface RuleAlertsPanelProps {
  id: string
  rule: RuleAlertIdentity & { name: string }
  filteredAlerts: readonly NormalizedAlert[]
  duplicateGroups: readonly ExplainableGroup[]
  onClose: () => void
}

const PAGE_SIZE = 25

function compactAlertId(id: string): string {
  return id.length > 22 ? `${id.slice(0, 8)}…${id.slice(-8)}` : id
}

const severityStyles: Record<Severity, string> = {
  Critical: 'bg-critical/10 text-critical',
  High: 'bg-high/10 text-high',
  Medium: 'bg-medium/10 text-medium',
  Low: 'bg-low/10 text-low',
  Info: 'bg-info/10 text-text-secondary',
  Unknown: 'bg-primary/10 text-primary',
}

export default function RuleAlertsPanel({
  id,
  rule,
  filteredAlerts,
  duplicateGroups,
  onClose,
}: RuleAlertsPanelProps) {
  const [page, setPage] = useState(0)
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null)
  const [groupId, setGroupId] = useState<string | null>(null)
  const [candidatesOnly, setCandidatesOnly] = useState(false)
  const [protectedOnly, setProtectedOnly] = useState(false)
  const { source, ruleId } = rule
  const alerts = useMemo(
    () => getRuleAlerts(filteredAlerts, { source, ruleId }),
    [filteredAlerts, source, ruleId],
  )
  const ruleMetadata = useMemo(() => getRuleMetadata(alerts), [alerts])
  const membership = useMemo(() => indexDuplicateMembership(duplicateGroups), [duplicateGroups])
  const summary = useMemo(() => getRuleDuplicateSummary(alerts, membership), [alerts, membership])
  const ruleGroups = useMemo(() => duplicateGroups
    .map((group, i) => ({ group, number: i + 1 }))
    .filter(({ group }) => summary.groupIds.has(group.id)), [duplicateGroups, summary])
  const selectedGroup = groupId !== null && summary.groupIds.has(groupId) ? groupId : null
  const selectedGroupEntry = ruleGroups.find(({ group }) => group.id === selectedGroup)
  const explanation = useMemo(
    () => selectedGroupEntry ? explainDuplicateGroup(selectedGroupEntry.group, filteredAlerts) : null,
    [selectedGroupEntry, filteredAlerts],
  )
  const protectionDetails = useMemo(
    () => selectedGroupEntry ? getGroupProtectionDetails(selectedGroupEntry.group, filteredAlerts) : null,
    [selectedGroupEntry, filteredAlerts],
  )
  const displayedAlerts = useMemo(
    () => filterProtectedAlerts(
      filterRuleDuplicateAlerts(alerts, membership, selectedGroup, candidatesOnly),
      membership, protectedOnly,
    ),
    [alerts, membership, selectedGroup, candidatesOnly, protectedOnly],
  )
  const pageCount = Math.max(1, Math.ceil(displayedAlerts.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount - 1)
  const start = currentPage * PAGE_SIZE
  const visibleAlerts = displayedAlerts.slice(start, start + PAGE_SIZE)
  const selectedAlert = visibleAlerts.find((alert) => alert.id === selectedAlertId)

  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="min-w-0 overflow-hidden rounded-md border border-border bg-surface"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-5">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="text-base font-semibold">Rule Details</h2>
          <p className="mt-2 break-words text-sm font-medium text-text-primary">{rule.name}</p>
          <p className="mt-1 break-words text-xs text-text-secondary">
            Rule ID: {rule.ruleId} · {rule.source}
          </p>
          <p className="mt-2 text-xs text-text-secondary">
            {alerts.length.toLocaleString('en-US')} matching alerts · Current dashboard filters · UTC
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close rule details"
          title="Close rule details"
          className="cursor-pointer rounded-md border border-border p-2 text-text-secondary hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X size={16} />
        </button>
      </div>

      <div className="border-b border-border p-5">
        <RuleMetadataDetails fields={ruleMetadata} totalAlerts={alerts.length} />
      </div>

      <div className="space-y-3 border-b border-border p-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {([
            ['Duplicate Groups', summary.groupIds.size],
            ['Representatives', summary.representatives],
            ['Duplicate Candidates', summary.candidates],
            ['Protected Candidates', summary.protectedCandidates],
          ] as const).map(([label, value]) => (
            <div key={label} className="rounded-md border border-border p-3">
              <p className="text-xs text-text-secondary">{label}</p>
              <p className="mt-1 font-mono text-lg font-semibold">{value.toLocaleString('en-US')}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-text-secondary">
          {summary.reducibleCandidates.toLocaleString('en-US')} non-protected candidates · {summary.notGrouped.toLocaleString('en-US')} not grouped.
          Duplicate candidates are not necessarily false positives. No alerts are removed.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs text-text-secondary">
            Duplicate Group
            <select
              value={selectedGroup ?? ''}
              onChange={(event) => { setGroupId(event.target.value || null); setPage(0); setSelectedAlertId(null) }}
              className="max-w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text-primary"
            >
              <option value="">All alerts</option>
              {ruleGroups.map(({ group, number }) => (
                <option key={group.id} value={group.id}>
                  Group #{number} ({group.alertIds.length.toLocaleString('en-US')} total){group.isProtected ? ' — Protected' : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-text-secondary">
            <input type="checkbox" checked={candidatesOnly} onChange={(event) => { setCandidatesOnly(event.target.checked); setPage(0); setSelectedAlertId(null) }} className="accent-primary" />
            Candidates only
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-text-secondary">
            <input type="checkbox" checked={protectedOnly} onChange={(event) => { setProtectedOnly(event.target.checked); setPage(0); setSelectedAlertId(null) }} className="accent-primary" />
            Protected groups only
          </label>
        </div>
        <p className="text-xs text-text-secondary">Groups come from the current dashboard detection result. Only alerts matching this rule and the selected filters are displayed; group totals may include other rules.</p>
        <p className="text-xs text-text-secondary">Protected groups are excluded from proposed reduction. Summary cards describe the current rule before local group filters.</p>
        {explanation && selectedGroupEntry ? (
          <DuplicateExplanation explanation={explanation} groupNumber={selectedGroupEntry.number} />
        ) : ruleGroups.length > 0 ? (
          <p className="text-xs text-text-secondary">Select a duplicate group above to inspect matching fields and timing.</p>
        ) : null}
        {protectionDetails && <GroupProtectionDetails details={protectionDetails} />}
      </div>

      <p className="px-5 py-2 text-xs text-text-secondary">Select an alert timestamp to inspect its raw and normalized event.</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1050px] text-left text-sm">
          <thead className="bg-sidebar">
            <tr>
              {['Timestamp (UTC)', 'Duplicate Status', 'Alert ID', 'Severity', 'Source IP', 'Destination IP', 'Username', 'Hostname', 'Action'].map((label) => (
                <th key={label} scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-medium text-text-secondary">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleAlerts.map((alert) => {
              const item = membership.get(alert.id)
              return (
                <tr key={alert.id} className="border-t border-border align-middle hover:bg-surface-hover">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">
                    <button
                      type="button"
                      onClick={() => setSelectedAlertId(alert.id)}
                      aria-haspopup="dialog"
                      aria-label={`Inspect alert ${alert.id} at ${alert.timestamp}`}
                      className="cursor-pointer font-mono text-xs text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      {alert.timestamp.replace('T', ' ').replace(/Z$/, '')}
                    </button>
                    {explanation?.offsets.has(alert.id) && (
                      <p className="mt-1 text-xs text-text-secondary">
                        {`${(explanation.offsets.get(alert.id) ?? 0) >= 0 ? '+' : ''}${(explanation.offsets.get(alert.id) ?? 0).toLocaleString('en-US', { maximumFractionDigits: 3 })} s from representative`}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {item ? (
                      <div className="flex flex-col items-start gap-1.5">
                        <span className={`inline-flex items-center rounded border px-2 py-1 text-xs font-medium leading-none ${item.status === 'representative' ? 'border-border text-text-primary' : 'border-transparent bg-primary/10 text-primary'}`}>
                          {item.status === 'representative' ? 'Representative' : 'Duplicate candidate'}
                        </span>
                        <p className="text-xs leading-tight text-text-secondary">Group #{item.groupNumber}</p>
                        {item.isProtected && <span className="text-xs font-medium text-high">Protected · retained</span>}
                      </div>
                    ) : <span className="text-xs text-text-secondary">Not grouped</span>}
                  </td>
                  <td className="w-44 max-w-52 px-4 py-3 font-mono text-xs">
                    {alert.id.length > 22 ? (
                      <details className="min-w-0">
                        <summary
                          className="cursor-pointer whitespace-nowrap text-text-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                          title={alert.id}
                          aria-label={`Show or hide full alert ID: ${alert.id}`}
                        >
                          {compactAlertId(alert.id)}
                        </summary>
                        <p className="mt-2 select-all break-all text-text-secondary">{alert.id}</p>
                      </details>
                    ) : <span className="break-all">{alert.id}</span>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className={`inline-flex items-center rounded px-2 py-1 text-xs font-medium leading-none ${severityStyles[alert.severity]}`}>{alert.severity}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{alert.sourceIp ?? '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{alert.destinationIp ?? '—'}</td>
                  <td className="break-all px-4 py-3">{alert.username ?? '—'}</td>
                  <td className="break-all px-4 py-3">{alert.hostname ?? '—'}</td>
                  <td className="break-all px-4 py-3">{alert.action ?? '—'}</td>
                </tr>
              )
            })}
            {visibleAlerts.length === 0 && (
              <tr><td colSpan={9} className="p-8 text-center text-text-secondary">No alerts match this rule and the selected filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-xs text-text-secondary">
        <span aria-live="polite">
          Showing {displayedAlerts.length ? start + 1 : 0}–{start + visibleAlerts.length} of {displayedAlerts.length.toLocaleString('en-US')} alerts
        </span>
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Previous page" onClick={() => { setPage(currentPage - 1); setSelectedAlertId(null) }} disabled={currentPage === 0} className="rounded-md border border-border p-2 hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={15} /></button>
          <span>Page {currentPage + 1} / {pageCount}</span>
          <button type="button" aria-label="Next page" onClick={() => { setPage(currentPage + 1); setSelectedAlertId(null) }} disabled={currentPage >= pageCount - 1} className="rounded-md border border-border p-2 hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight size={15} /></button>
        </div>
      </div>
      {selectedAlert && (
        <AlertEventDetails key={selectedAlert.id} alert={selectedAlert} onClose={() => setSelectedAlertId(null)} />
      )}
    </section>
  )
}
