import { useState } from 'react'
import { AlertTriangle, CheckCircle, Info } from 'lucide-react'
import type { ValidatedImportResult } from '../../types/dataQuality'
import { IMPORT_LIMITS } from '../../core/import/importConfig'

interface ImportPreviewProps {
  result: ValidatedImportResult
  onClose: () => void
  onImport: () => void
  isImported: boolean
  importError: string | null
  canImport: boolean
}

const panelClass = 'min-w-0 rounded-md border border-border bg-surface p-5'
const buttonClass = 'rounded-md border border-border px-3 py-2 text-sm text-text-primary hover:bg-surface-hover disabled:opacity-50'
const issuePageSize = 50
const displayLimit = 30_000

function percent(value: number | null): string {
  return value === null ? 'N/A' : `${value.toFixed(1)}%`
}

function displayText(value: string | number | undefined): string {
  if (value === undefined || value === '') return '—'
  const text = String(value)
  return text.length > 180 ? `${text.slice(0, 180)}…` : text
}

function displayJson(value: unknown): string {
  const text = JSON.stringify(value, null, 2) ?? 'null'
  return text.length > displayLimit
    ? `${text.slice(0, displayLimit)}\n… [Display truncated; original data retained]`
    : text
}

const severityClass: Record<string, string> = {
  Critical: 'text-critical', High: 'text-high', Medium: 'text-medium',
  Low: 'text-low', Info: 'text-text-secondary', Unknown: 'text-primary',
}

export default function ImportPreview({ result, onClose, onImport, isImported, importError, canImport }: ImportPreviewProps) {
  const [acceptedRejections, setAcceptedRejections] = useState(false)
  const readyToImport = canImport && result.success && Boolean(result.dataset?.alerts.length) && (isImported || result.rejectedRows === 0 || acceptedRejections)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [issuePage, setIssuePage] = useState(0)
  const quality = result.quality
  const alerts = result.dataset?.alerts ?? []
  const sample = alerts.slice(0, IMPORT_LIMITS.previewRows)
  const selected = sample.find(alert => alert.id === selectedId) ?? sample[0]
  const normalized = selected
    ? Object.fromEntries(Object.entries(selected).filter(([key]) => key !== 'raw'))
    : null
  const pageCount = Math.max(1, Math.ceil(result.issues.length / issuePageSize))
  const visibleIssues = result.issues.slice(issuePage * issuePageSize, (issuePage + 1) * issuePageSize)

  return (
    <div className="min-w-0 space-y-4">
      <section className={panelClass}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Import Preview</h2>
            <p className="mt-1 text-xs text-text-secondary">{isImported ? 'This dataset is imported and available in the workspace.' : 'Full-file normalization results. Nothing has been added to the dashboard.'}</p>
          </div>
          <button type="button" className={buttonClass} onClick={onClose}>Close Preview</button>
        </div>
        <div role="status" className="mt-4 flex items-start gap-2 rounded-md border border-border bg-background p-3">
          {result.success ? <CheckCircle size={18} className="shrink-0 text-primary" /> : <AlertTriangle size={18} className="shrink-0 text-critical" />}
          <div>
            <p className="text-sm font-medium">{!result.success ? 'No valid alerts remain' : isImported ? 'Dataset imported' : result.rejectedRows ? 'Preview ready — review rejected records' : 'Preview ready'}</p>
            <p className="mt-1 text-xs text-text-secondary">{result.dataset?.metadata.name ?? 'No dataset created'} · {result.rejectedRows ? 'Rejected rows are excluded from analytics.' : isImported ? 'All accepted alerts are available in the dataset.' : 'Review the normalized data before importing.'}</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[
            { name: 'Total Records', value: result.totalRows },
            { name: 'Accepted Records', value: result.importedAlerts },
            { name: 'Rejected Records', value: result.rejectedRows },
            { name: 'Total Issues', value: result.totalIssues },
          ].map(metric => (
            <div key={metric.name} className="rounded-md border border-border bg-background p-3">
              <p className="text-xs text-text-secondary">{metric.name}</p>
              <p className="mt-2 font-mono text-xl font-semibold">{metric.value.toLocaleString('en-US')}</p>
            </div>
          ))}
        </div>
        {result.dataset && <p className="mt-3 break-words text-xs text-text-secondary">Observed range (UTC): {result.dataset.metadata.startTime ?? 'N/A'} — {result.dataset.metadata.endTime ?? 'N/A'}</p>}
      </section>

      <section className={panelClass}>
        <h2 className="text-base font-semibold">Data Quality</h2>
        <p className="mt-1 text-xs text-text-secondary">Import quality heuristic, not a detection effectiveness score.</p>
        <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[
            { label: 'Quality Score', value: percent(quality.score) },
            { label: 'Acceptance Rate', value: percent(quality.acceptanceRate) },
            { label: 'Known Severity', value: percent(quality.knownSeverityRate) },
            { label: 'Classification Coverage', value: percent(quality.classificationCoverage) },
          ].map(metric => (
            <div key={metric.label} className="rounded-md border border-border bg-background p-3">
              <p className="text-xs text-text-secondary">{metric.label}</p>
              <p className="mt-2 font-mono text-xl font-semibold text-primary">{metric.value}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-text-secondary">{quality.selectedFields.length ? `Expected fields: ${quality.selectedFields.join(', ')}` : 'No optional fields selected for scoring. Score uses acceptance rate and known severity only.'}</p>
        {quality.classificationCoverage === 0 && <p className="mt-3 flex items-start gap-2 text-xs text-text-secondary"><Info size={15} className="shrink-0 text-primary" />No classified alerts. TP/FP analytics are unavailable; this does not lower the quality score.</p>}
        <h3 className="mt-5 text-sm font-semibold">Field Completeness</h3>
        <p className="mt-1 text-xs text-text-secondary">Coverage among accepted records. Optional fields may legitimately be absent.</p>
        <div className="mt-3 overflow-x-auto rounded-md border border-border">
          <table className="w-full text-left text-xs">
            <thead className="bg-background text-text-secondary"><tr>{['Field', 'Present', 'Missing', 'Coverage'].map(label => <th key={label} className="px-3 py-2 font-medium">{label}</th>)}</tr></thead>
            <tbody>{quality.fields.map(field => (
              <tr key={field.field} className="border-t border-border">
                <td className="px-3 py-2">{field.field}</td>
                <td className="px-3 py-2 font-mono">{field.present.toLocaleString('en-US')}</td>
                <td className="px-3 py-2 font-mono">{field.missing.toLocaleString('en-US')}</td>
                <td className="min-w-28 px-3 py-2"><div className="flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border"><div className="h-full rounded-full bg-primary" style={{ width: `${field.percentage ?? 0}%` }} /></div><span className="font-mono">{percent(field.percentage)}</span></div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>

      <section className={panelClass}>
        <h2 className="text-base font-semibold">Normalized Alerts</h2>
        <p className="mt-1 text-xs text-text-secondary">Showing {sample.length.toLocaleString('en-US')} of {alerts.length.toLocaleString('en-US')} accepted alerts, ordered by timestamp. Select a row to inspect the original record.</p>
        {sample.length === 0 ? <p className="mt-4 text-sm text-text-secondary">No accepted alerts to preview.</p> : (
          <>
            <div className="mt-4 max-h-96 overflow-auto rounded-md border border-border">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-background text-text-secondary"><tr>{['Timestamp (UTC)', 'Rule Name', 'Severity', 'Source', 'Source IP', 'Destination IP', 'Username', 'Classification'].map(label => <th key={label} className="whitespace-nowrap px-3 py-3 font-medium">{label}</th>)}</tr></thead>
                <tbody>{sample.map(alert => (
                  <tr key={alert.id} className={`border-t border-border ${selected?.id === alert.id ? 'bg-primary/10' : 'hover:bg-surface-hover'}`}>
                    <td className="whitespace-nowrap px-3 py-2"><button type="button" aria-pressed={selected?.id === alert.id} className="font-mono text-primary hover:underline" onClick={() => setSelectedId(alert.id)}>{alert.timestamp}</button></td>
                    <td className="max-w-64 break-words px-3 py-2">{displayText(alert.ruleName)}</td>
                    <td className={`px-3 py-2 font-medium ${severityClass[alert.severity] ?? 'text-text-secondary'}`}>{alert.severity}</td>
                    <td className="max-w-48 break-words px-3 py-2">{displayText(alert.source)}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono">{displayText(alert.sourceIp)}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono">{displayText(alert.destinationIp)}</td>
                    <td className="max-w-48 break-words px-3 py-2">{displayText(alert.username)}</td>
                    <td className="whitespace-nowrap px-3 py-2">{alert.classification}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            {selected && <div className="mt-4 grid min-w-0 gap-3 xl:grid-cols-2">
              <div className="min-w-0 rounded-md border border-border bg-background p-3">
                <h3 className="text-sm font-medium">Raw Record</h3>
                <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-all font-mono text-xs text-text-secondary">{displayJson(selected.raw)}</pre>
              </div>
              <div className="min-w-0 rounded-md border border-border bg-background p-3">
                <h3 className="text-sm font-medium">Normalized Alert</h3>
                <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-all font-mono text-xs text-text-secondary">{displayJson(normalized)}</pre>
              </div>
            </div>}
          </>
        )}
      </section>

      <section className={panelClass}>
        <h2 className="text-base font-semibold">Import Diagnostics</h2>
        <p className="mt-1 text-xs text-text-secondary">{result.totalIssues.toLocaleString('en-US')} {result.totalIssues === 1 ? 'issue' : 'issues'} across parsing and normalization; multiple issues can belong to one record.</p>
        {result.totalIssues === 0 ? <p className="mt-3 flex items-center gap-2 text-sm text-text-secondary"><CheckCircle size={17} className="text-primary" />No parser or normalization issues reported.</p> : (
          <>
            <div className="mt-3 max-h-96 overflow-auto rounded-md border border-border">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-background text-text-secondary"><tr>{['Record', 'Severity', 'Code', 'Field', 'Message'].map(label => <th key={label} className="px-3 py-2 font-medium">{label}</th>)}</tr></thead>
                <tbody>{visibleIssues.map((issue, index) => (
                  <tr key={issuePage * issuePageSize + index} className="border-t border-border">
                    <td className="px-3 py-2 font-mono">{issue.rowNumber ?? '—'}</td>
                    <td className={`px-3 py-2 ${issue.severity === 'error' ? 'text-critical' : 'text-high'}`}>{issue.severity}</td>
                    <td className="px-3 py-2 font-mono">{issue.code}</td>
                    <td className="px-3 py-2">{issue.field ?? '—'}</td>
                    <td className="min-w-48 break-words px-3 py-2">{displayText(issue.message)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
              <span>{result.issues.length.toLocaleString('en-US')} stored issue details · {quality.omittedIssueCount.toLocaleString('en-US')} omitted</span>
              <div className="flex items-center gap-2"><button type="button" className={buttonClass} disabled={issuePage === 0} onClick={() => setIssuePage(page => page - 1)}>Previous</button><span>{issuePage + 1} / {pageCount}</span><button type="button" className={buttonClass} disabled={issuePage + 1 >= pageCount} onClick={() => setIssuePage(page => page + 1)}>Next</button></div>
            </div>
          </>
        )}
        <div className="mt-4 border-t border-border pt-4">
          {!isImported && result.success && result.rejectedRows > 0 && (
            <label className="mb-3 flex items-start gap-2 text-sm text-high">
              <input type="checkbox" className="mt-1 accent-primary" checked={acceptedRejections} onChange={event => setAcceptedRejections(event.target.checked)} />
              I reviewed the rejected records and agree to import only the accepted alerts.
            </label>
          )}
          <button type="button" disabled={!readyToImport} onClick={onImport} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {isImported ? 'Open in Overview' : 'Import Dataset'}
          </button>
          <p className="mt-2 text-xs text-text-secondary">{isImported ? 'This preview has already been imported. Opening it again does not create a copy.' : 'Import adds the accepted alerts to the in-memory workspace. Existing datasets are retained. Reloading or closing the application clears them.'}</p>
          {importError && <p role="alert" className="mt-3 break-words text-sm text-critical">{importError}</p>}
        </div>
      </section>
    </div>
  )
}
