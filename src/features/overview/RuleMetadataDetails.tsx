import { Info } from 'lucide-react'
import type { RuleMetadataField } from '../../core/analytics/ruleMetadata'

interface RuleMetadataDetailsProps {
  fields: readonly RuleMetadataField[]
  totalAlerts: number
}

export default function RuleMetadataDetails({ fields, totalAlerts }: RuleMetadataDetailsProps) {
  const hasMetadata = fields.some(field => field.populatedAlerts > 0)
  const hasLogic = fields.some(field => field.key === 'logic' && field.populatedAlerts > 0)
  if (!hasMetadata) {
    return (
      <section className="min-w-0 rounded-md border border-border p-4">
        <h2 className="text-sm font-medium text-text-primary">
          Original SIEM Rule · Metadata unavailable
        </h2>
        <div className="mt-3 flex items-start gap-2 text-xs text-text-secondary">
          <Info size={16} className="shrink-0 text-primary" />
          <div className="min-w-0 space-y-1">
            <p>No rule definition or supported metadata was supplied.</p>
            <p>Checked {totalAlerts.toLocaleString('en-US')} matching alerts under current dashboard filters. NoiseHunt grouping logic is separate.</p>
          </div>
        </div>
      </section>
    )
  }
  return (
    <details className="min-w-0 rounded-md border border-border p-4">
      <summary className="cursor-pointer text-sm font-medium text-text-primary focus-visible:outline-2 focus-visible:outline-primary">
        Original SIEM Rule · Imported metadata
      </summary>
      <div className="mt-3 space-y-3">
        <div className="flex items-start gap-2 text-xs text-text-secondary">
          <Info size={16} className="shrink-0 text-primary" />
          <p>Checked {totalAlerts.toLocaleString('en-US')} matching alerts under current dashboard filters. Imported values are not verified SIEM configuration. This is separate from NoiseHunt duplicate grouping logic.</p>
        </div>
        {!hasLogic && <p className="text-xs text-text-secondary">Rule definition unavailable. No original detection logic was supplied in the supported fields.</p>}
        <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-2">
          {fields.map(field => (
            <div key={field.key} className={`min-w-0 rounded-md border border-border p-3 ${field.key === 'logic' || field.key === 'description' ? 'lg:col-span-2' : ''}`}>
              <h3 className="text-xs font-medium text-text-secondary">{field.label}</h3>
              {field.values.length === 0 ? <p className="mt-2 text-sm text-text-secondary">Not available</p> : (
                <div className="mt-2 space-y-2">
                  <p className="text-xs text-text-secondary">Present in {field.populatedAlerts.toLocaleString('en-US')} / {totalAlerts.toLocaleString('en-US')} alerts</p>
                  {(field.values.length > 1 || field.hasAdditionalValues) && (
                    <p className="text-xs text-high">Multiple supplied values — review original rule configuration.</p>
                  )}
                  {field.values.map(({ value, alertCount }, index) => (
                    <div key={index} className="min-w-0 rounded border border-border p-2">
                      <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all font-mono text-xs text-text-primary">{value}</pre>
                      <p className="mt-1 text-xs text-text-secondary">Observed in {alertCount.toLocaleString('en-US')} alerts</p>
                    </div>
                  ))}
                  {field.hasAdditionalValues && <p className="text-xs text-text-secondary">Showing first 3 distinct values. Additional values exist in the source records.</p>}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </details>
  )
}
