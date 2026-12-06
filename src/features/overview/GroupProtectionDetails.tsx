import type { getGroupProtectionDetails } from '../../core/analytics/protectedAlerts'

type Details = ReturnType<typeof getGroupProtectionDetails>

export default function GroupProtectionDetails({ details }: { details: Details }) {
  return (
    <section className="min-w-0 space-y-3 rounded-md border border-border bg-background p-4">
      <div>
        <h3 className="text-sm font-semibold text-text-primary">Group Protection</h3>
        <p className={`mt-1 text-xs font-medium ${details.isProtected ? 'text-high' : 'text-text-secondary'}`}>
          {details.isProtected ? 'Protected — excluded from proposed reduction' : 'Not protected by the current detector result'}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-md border border-border p-3">
          <dt className="text-xs text-text-secondary">Protected candidates</dt>
          <dd className="mt-1 font-mono text-lg font-semibold">{details.protectedCandidates?.toLocaleString('en-US') ?? '—'}</dd>
        </div>
        <div className="rounded-md border border-border p-3">
          <dt className="text-xs text-text-secondary">Non-protected candidates</dt>
          <dd className="mt-1 font-mono text-lg font-semibold">{details.reducibleCandidates?.toLocaleString('en-US') ?? '—'}</dd>
        </div>
      </dl>
      <div>
        <h4 className="text-xs font-semibold text-text-primary">Observed group severities</h4>
        <p className="mt-1 text-xs text-text-secondary">{details.availableAlerts.toLocaleString('en-US')} of {details.totalAlerts.toLocaleString('en-US')} group members available. Counts describe the entire group, not only this rule.</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {details.severityCounts.map(([severity, count]) => (
            <li key={severity} className="rounded border border-border px-2 py-1 text-xs text-text-primary">{severity}: {count.toLocaleString('en-US')}</li>
          ))}
        </ul>
        {details.missingAlerts > 0 && <p className="mt-2 text-xs text-text-secondary">Severity evidence is incomplete.</p>}
      </div>
      <p className="text-xs text-text-secondary">Protection status comes from the detector. The exact active protection policy and triggering severity are not included in this result; observed severities alone do not establish the reason.</p>
      <p className="text-xs text-text-secondary">{details.isProtected ? 'All members of this group are retained in the reduction simulation.' : 'Non-protected candidates are grouping suggestions, not authorization to suppress alerts.'} No alerts are removed.</p>
    </section>
  )
}
