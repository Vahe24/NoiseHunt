import type { explainDuplicateGroup } from '../../core/analytics/duplicateExplanation'

type Explanation = ReturnType<typeof explainDuplicateGroup>

const fieldLabels: Record<string, string> = {
  ruleId: 'Rule ID', ruleName: 'Rule Name', source: 'Source',
  sourceIp: 'Source IP', destinationIp: 'Destination IP',
  sourcePort: 'Source Port', destinationPort: 'Destination Port',
  username: 'Username', hostname: 'Hostname', severity: 'Severity',
  protocol: 'Protocol', action: 'Action', category: 'Category', eventId: 'Event ID',
}

function formatTime(value: string | null) {
  return value ? value.replace('T', ' ').replace(/Z$/, ' UTC') : 'Unavailable'
}

export default function DuplicateExplanation({ explanation, groupNumber }: {
  explanation: Explanation
  groupNumber: number
}) {
  return (
    <section className="min-w-0 space-y-4 rounded-md border border-border bg-background p-4">
      <div>
        <h3 className="text-sm font-semibold text-text-primary">Duplicate Detection Explanation · Group #{groupNumber}</h3>
        <p className="mt-1 text-xs text-text-secondary">NoiseHunt grouping evidence — not the original SIEM detection rule. All metrics below describe the entire group, which may include other rules.</p>
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <h4 className="mb-2 text-xs font-semibold text-text-primary">Matching Fields</h4>
          {explanation.fields.length ? (
            <dl className="divide-y divide-border rounded-md border border-border">
              {explanation.fields.map(({ field, value }) => (
                <div key={field} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-3 px-3 py-2 text-xs">
                  <dt className="break-words text-text-secondary">{Object.prototype.hasOwnProperty.call(fieldLabels, field) ? fieldLabels[field] : field}</dt>
                  <dd className="min-w-0 break-all font-mono text-text-primary">{value}</dd>
                </div>
              ))}
            </dl>
          ) : <p className="text-xs text-text-secondary">Grouping field values are unavailable in this result.</p>}
        </div>
        <div className="min-w-0">
          <h4 className="mb-2 text-xs font-semibold text-text-primary">Group Timing</h4>
          <dl className="divide-y divide-border rounded-md border border-border">
            {[
              ['First seen', formatTime(explanation.firstSeen)],
              ['Last seen', formatTime(explanation.lastSeen)],
              ['Representative', formatTime(explanation.representativeTimestamp)],
              ['Actual duration', explanation.durationSeconds === null ? 'Unavailable' : `${explanation.durationSeconds.toLocaleString('en-US', { maximumFractionDigits: 3 })} s`],
            ].map(([label, value]) => (
              <div key={label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-3 px-3 py-2 text-xs">
                <dt className="text-text-secondary">{label}</dt>
                <dd className="break-words font-mono text-text-primary">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-text-secondary">Configured detection window is not included in this result. Actual duration is not the configured limit.</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Group alerts', explanation.totalAlerts.toLocaleString('en-US')],
          ['Candidates', explanation.candidates?.toLocaleString('en-US') ?? '—'],
          ['Non-protected candidates', explanation.reducibleCandidates?.toLocaleString('en-US') ?? '—'],
          ['Potential group reduction', explanation.potentialReduction === null ? '—' : `${explanation.potentialReduction.toFixed(1)}%`],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0 rounded-md border border-border p-3">
            <p className="text-xs text-text-secondary">{label}</p>
            <p className="mt-1 font-mono text-lg font-semibold text-text-primary">{value}</p>
          </div>
        ))}
      </div>
      {explanation.isProtected && <p className="text-xs text-text-secondary">This group is protected by the detection configuration. No reduction is proposed.</p>}
      <p className="text-xs text-text-secondary">Potential reduction is a simulation, not a false-positive verdict. No alerts are removed.</p>
    </section>
  )
}
