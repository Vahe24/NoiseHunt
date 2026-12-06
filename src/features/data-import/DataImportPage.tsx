import { useMemo, useRef, useState } from 'react'
import type { DragEvent, SetStateAction } from 'react'
import { Upload, FileText, ShieldCheck, AlertTriangle, CheckCircle, X, Info } from 'lucide-react'

import type { SIEMProvider } from '../../types/dataset'
import type { PreparedImport, ValidatedImportResult } from '../../types/dataQuality'
import type { ImportConfig, ImportProgress, ImportTimestampFormat, MappableAlertField } from '../../types/import'
import type { CsvDelimiter } from '../../core/parsers/csvParser'
import { prepareImport } from '../../core/import/importPipeline'
import { formatFileSize, IMPORT_LIMITS } from '../../core/import/importConfig'
import { prepareProfileImport, resolveSeverityScale } from '../../core/profiles/importProfiles'
import { MAPPABLE_FIELDS } from '../../core/mapping/fieldAliases'
import { updateFieldMapping, validateFieldMapping } from '../../core/mapping/fieldMapping'
import { validateMappingContent } from '../../core/validation/mappingContentValidation'
import { createImportPreview, splitMappingWarnings } from '../../core/import/previewImport'
import ImportPreview from './ImportPreview'
import { useDatasetStore } from '../../store/datasetStore'

const PROVIDERS: { value: SIEMProvider; label: string }[] = [
  { value: 'generic', label: 'Generic SIEM' },
  { value: 'trellix', label: 'Trellix ESM' },
  { value: 'splunk', label: 'Splunk ES' },
  { value: 'wazuh', label: 'Wazuh 4.x Alerts' },
  { value: 'sentinel', label: 'Microsoft Sentinel' },
]

const FIELD_LABELS: Record<MappableAlertField, string> = {
  originalId: 'Original Alert ID',
  timestamp: 'Timestamp',
  ruleId: 'Rule ID',
  ruleName: 'Rule Name',
  severity: 'Severity',
  source: 'Source',
  vendor: 'Vendor',
  product: 'Product',
  sourceIp: 'Source IP',
  destinationIp: 'Destination IP',
  sourcePort: 'Source Port',
  destinationPort: 'Destination Port',
  protocol: 'Protocol',
  username: 'Username',
  hostname: 'Hostname',
  category: 'Category',
  action: 'Action',
  message: 'Message',
  eventId: 'Event ID',
  mitreTactic: 'MITRE Tactic',
  mitreTechnique: 'MITRE Technique',
  classification: 'Classification',
}

const inputClass = 'w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50'
const panelClass = 'min-w-0 rounded-md border border-border bg-surface p-5'
const secondaryButton = 'rounded-md border border-border px-3 py-2 text-sm text-text-primary hover:bg-surface-hover disabled:opacity-50'

interface DataImportPageProps {
  onImportDataset: (result: ValidatedImportResult) => void
}

export default function DataImportPage({ onImportDataset }: DataImportPageProps) {
  const datasets = useDatasetStore(state => state.datasets)
  const inputRef = useRef<HTMLInputElement>(null)
  const busyRef = useRef(false)
  const dragDepth = useRef(0)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [prepared, setPrepared] = useState<PreparedImport | null>(null)
  const [config, setConfigState] = useState<ImportConfig | null>(null)
  const [progress, setProgress] = useState<ImportProgress | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [delimiter, setDelimiter] = useState<'auto' | CsvDelimiter>('auto')
  const [jsonMode, setJsonMode] = useState<'auto' | 'json' | 'ndjson'>('auto')
  const [confirmWazuh, setConfirmWazuhState] = useState(false)
  const [preview, setPreview] = useState<ValidatedImportResult | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const isImported = Boolean(preview?.dataset && datasets.some(item => item.metadata.id === preview.dataset?.metadata.id))

  function clearPreview() {
    setPreview(null)
    setPreviewError(null)
    setImportError(null)
  }

  // Invalidate results whenever settings change, including asynchronous file replacement.
  function setConfig(value: SetStateAction<ImportConfig | null>) {
    clearPreview()
    setConfigState(value)
  }

  function setConfirmWazuh(value: boolean) {
    clearPreview()
    setConfirmWazuhState(value)
  }

  const firstProfileMatch = prepared?.suggestedProfiles[0]
  const secondProfileMatch = prepared?.suggestedProfiles[1]
  const suggestedProfile = firstProfileMatch &&
    (!secondProfileMatch || firstProfileMatch.confidence > secondProfileMatch.confidence)
    ? firstProfileMatch.profile
    : null

  const validation = prepared && config
    ? validateFieldMapping(config.fieldMapping, prepared.parsed.headers, config.defaultSource)
    : null
  const supportsWazuhScale = prepared && config
    ? resolveSeverityScale(config, prepared.parsed.format) === 'wazuh-level'
    : false
  const severityScale = supportsWazuhScale && confirmWazuh ? 'wazuh-level' : 'text'
  const contentValidation = useMemo(
    () => prepared && config
      ? validateMappingContent(prepared.parsed, config, severityScale)
      : null,
    [prepared, config, severityScale],
  )
  const mappingReady = Boolean(validation?.isValid && contentValidation?.isValid)
  const mappingMessages = splitMappingWarnings(validation?.warnings ?? [])
  const hasMappingWarnings = Boolean(mappingMessages.actionable.length || contentValidation?.warnings.length)

  function handlePreview() {
    if (!prepared || !config || !mappingReady || busyRef.current) return
    clearPreview()
    try {
      // The pipeline validates all records and returns an in-memory draft only.
      const result = createImportPreview(prepared, config, { severityScale })
      setPreview(result)
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Preview failed.')
    }
  }

  function handleImportDataset() {
    if (!preview || !mappingReady || busyRef.current) return
    setImportError(null)
    try {
      onImportDataset(preview)
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Dataset import failed.')
    }
  }

  async function handleFile(selected: File) {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setError(null)
    setPrepared(null)
    setConfig(null)
    setConfirmWazuh(false)
    setProgress(null)
    setFile(selected)

    try {
      const result = await prepareImport(selected, {
        csv: delimiter === 'auto' ? {} : { delimiter },
        json: { mode: jsonMode },
        onProgress: setProgress,
      })
      const first = result.suggestedProfiles[0]
      const second = result.suggestedProfiles[1]
      // Prefer generic if the highest score is tied.
      const provider = first && (!second || first.confidence > second.confidence)
        ? first.profile.provider
        : 'generic'
      const selection = prepareProfileImport(result.parsed, provider, selected.name)
      setPrepared(result)
      setConfig(selection.config)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File preparation failed.')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  function selectFiles(files: FileList | null) {
    if (!files?.length || busyRef.current) return
    if (files.length !== 1) {
      setError('Select exactly one file per import.')
      return
    }
    const selected = files[0]
    if (selected) void handleFile(selected)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepth.current = 0
    setDragging(false)
    selectFiles(event.dataTransfer.files)
  }

  function clearFile() {
    if (busyRef.current) return
    setFile(null)
    setPrepared(null)
    setConfig(null)
    setProgress(null)
    setError(null)
    setConfirmWazuh(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  function changeProfile(provider: SIEMProvider) {
    if (!prepared || !config) return
    const selection = prepareProfileImport(prepared.parsed, provider, config.datasetName)
    setConfig(selection.config)
    setConfirmWazuh(false)
  }

  function changeMapping(field: MappableAlertField, header: string | null) {
    if (!prepared) return
    setConfig(current => current ? {
      ...current,
      fieldMapping: updateFieldMapping(current.fieldMapping, field, header, prepared.parsed.headers),
    } : null)
    if (field === 'severity') setConfirmWazuh(false)
  }

  return (
    <div className="space-y-6">
      <section className={panelClass}>
        <div className="flex flex-wrap items-center gap-3">
          {['Upload', 'Profile', 'Mapping', 'Preview', 'Import'].map((label, index) => (
            <div key={label} className="flex items-center gap-2">
              <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium ${index === 0 && !prepared || index === 2 && prepared && !preview || index === 3 && preview ? 'bg-primary text-white' : 'bg-background text-text-secondary'}`}>
                {(prepared && index < 2) || (preview && index === 2) || (isImported && index >= 3) ? <CheckCircle size={15} /> : index + 1}
              </span>
              <span className="text-xs text-text-secondary">{label}</span>
              {index < 4 && <span className="mx-1 text-text-secondary">/</span>}
            </div>
          ))}
        </div>
      </section>

      <section className={panelClass}>
        <h2 className="text-base font-semibold">Upload SIEM Alerts</h2>
        <p className="mt-1 text-xs text-text-secondary">Select one exported alert file. Processing stays in your browser.</p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs text-text-secondary">
            CSV delimiter
            <select className={inputClass} value={delimiter} disabled={busy} onChange={event => setDelimiter(event.target.value as 'auto' | CsvDelimiter)}>
              <option value="auto">Automatic detection</option>
              <option value=",">Comma (,)</option>
              <option value=";">Semicolon (;)</option>
              <option value={'\t'}>Tab</option>
              <option value="|">Pipe (|)</option>
            </select>
          </label>
          <label className="space-y-1 text-xs text-text-secondary">
            JSON format
            <select className={inputClass} value={jsonMode} disabled={busy} onChange={event => setJsonMode(event.target.value as 'auto' | 'json' | 'ndjson')}>
              <option value="auto">Based on file extension</option>
              <option value="json">Standard JSON</option>
              <option value="ndjson">NDJSON / JSON Lines</option>
            </select>
          </label>
        </div>
        <p className="mt-2 text-xs text-text-secondary">Parsing options apply when a file is selected or re-read.</p>

        <input ref={inputRef} type="file" accept=".csv,.json,.ndjson,.jsonl" className="hidden" disabled={busy} onChange={event => { selectFiles(event.currentTarget.files); event.currentTarget.value = '' }} />
        <div
          className={`mt-5 flex flex-col items-center rounded-md border border-dashed p-10 text-center transition-colors ${dragging ? 'border-primary bg-primary/10' : 'border-border bg-background'}`}
          onDragEnter={event => { event.preventDefault(); dragDepth.current++; if (!busyRef.current) setDragging(true) }}
          onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = busyRef.current ? 'none' : 'copy' }}
          onDragLeave={event => { event.preventDefault(); dragDepth.current = Math.max(0, dragDepth.current - 1); if (dragDepth.current === 0) setDragging(false) }}
          onDrop={handleDrop}
        >
          <Upload size={34} className="text-primary" />
          <h3 className="mt-4 font-medium">{busy ? 'Reading file...' : 'Drag and drop your file here'}</h3>
          <p className="mt-2 text-xs text-text-secondary">CSV, JSON, NDJSON, JSONL · Maximum {IMPORT_LIMITS.maxFileSize / 1024 / 1024} MiB</p>
          <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className="mt-5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50">Browse Files</button>
        </div>

        {file && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-md border border-border bg-background p-3">
            <FileText size={22} className="shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="break-all text-sm font-medium">{file.name}</p>
              <p className="text-xs text-text-secondary">{formatFileSize(file.size)}</p>
            </div>
            <button type="button" className={secondaryButton} disabled={busy} onClick={() => void handleFile(file)}>Re-read file</button>
            <button type="button" aria-label="Remove selected file" className={secondaryButton} disabled={busy} onClick={clearFile}><X size={16} /></button>
          </div>
        )}
        {progress && !error && progress.stage !== 'failed' && <p role="status" className="mt-3 text-xs text-text-secondary">{progress.message}</p>}
        {error && <div role="alert" className="mt-3 flex items-start gap-2 rounded-md border border-critical/30 p-3 text-sm text-critical"><AlertTriangle size={17} className="shrink-0" /><span className="break-words">{error}</span></div>}
      </section>

      {prepared && config && validation && contentValidation && (
        <>
          <section className={panelClass}>
            <h2 className="text-base font-semibold">File Analysis</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
              {[
                { name: 'Total Records', value: prepared.parsed.totalRows },
                { name: 'Parsed Records', value: prepared.parsed.rows.length },
                { name: 'Rejected Records', value: prepared.parsed.rejectedRows },
                { name: 'Available Fields', value: prepared.parsed.headers.length },
              ].map(metric => (
                <div key={metric.name} className="rounded-md border border-border bg-background p-3">
                  <p className="text-xs text-text-secondary">{metric.name}</p>
                  <p className="mt-2 font-mono text-xl font-semibold">{metric.value.toLocaleString('en-US')}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-text-secondary">Parser statistics only. Normalization results are shown separately in Import Preview.</p>
            {prepared.parsed.totalIssues > 0 && (
              <details className="mt-4 rounded-md border border-border p-3">
                <summary className="cursor-pointer text-sm text-high">Parser diagnostics — {prepared.parsed.totalIssues.toLocaleString('en-US')} {prepared.parsed.totalIssues === 1 ? 'issue' : 'issues'}</summary>
                <div className="mt-3 max-h-64 space-y-2 overflow-auto">
                  {prepared.parsed.issues.slice(0, 100).map((issue, index) => (
                    <p key={index} className="break-words text-xs text-text-secondary">{issue.rowNumber !== undefined ? `Record ${issue.rowNumber} · ` : ''}{issue.code}: {issue.message}</p>
                  ))}
                  {prepared.parsed.totalIssues > 100 && <p className="text-xs text-text-secondary">Showing at most 100 issue details.</p>}
                </div>
              </details>
            )}
          </section>

          <section className={panelClass}>
            <h2 className="text-base font-semibold">SIEM Profile & Import Settings</h2>
            <p className="mt-1 text-xs text-text-secondary">Confirm the source and select the appropriate import profile. Changing the profile resets the mapping and profile settings.</p>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <label className="space-y-1 text-xs text-text-secondary">SIEM Profile
                <select className={inputClass} value={config.provider} onChange={event => changeProfile(event.target.value as SIEMProvider)}>
                  {PROVIDERS.map(provider => (
                    <option key={provider.value} value={provider.value}>{provider.label}</option>
                  ))}
                </select>
                <span className="flex items-start gap-1.5 text-xs text-text-secondary">
                  <Info size={13} className="mt-0.5 shrink-0 text-primary" />
                  <span>{suggestedProfile
                    ? `Suggested profile: ${suggestedProfile.name}. Based on column names only; verify the actual source.`
                    : 'No unique vendor profile suggested. Select the known source or use Generic SIEM.'}</span>
                </span>
              </label>
              <label className="space-y-1 text-xs text-text-secondary">Dataset Name
                <input className={inputClass} value={config.datasetName} onChange={event => setConfig({ ...config, datasetName: event.target.value })} />
              </label>
              <label className="space-y-1 text-xs text-text-secondary">Default Source (fallback)
                <input className={inputClass} value={config.defaultSource ?? ''} onChange={event => setConfig({ ...config, defaultSource: event.target.value })} placeholder="e.g. Firewall export" />
              </label>
              <label className="space-y-1 text-xs text-text-secondary">Timestamp Format
                <select className={inputClass} value={config.timestampConfig.format} onChange={event => setConfig({ ...config, timestampConfig: { ...config.timestampConfig, format: event.target.value as ImportTimestampFormat } })}>
                  <option value="auto">Automatic</option><option value="iso">ISO date & time</option><option value="unix-seconds">Unix seconds</option><option value="unix-milliseconds">Unix milliseconds</option>
                </select>
              </label>
              <label className="space-y-1 text-xs text-text-secondary">Missing Timezone
                <select className={inputClass} value={config.timestampConfig.missingTimezone} onChange={event => setConfig({ ...config, timestampConfig: { ...config.timestampConfig, missingTimezone: event.target.value === 'assume-utc' ? 'assume-utc' : 'reject' } })}>
                  <option value="reject">Reject ambiguous timestamps</option><option value="assume-utc">Assume UTC (only if verified)</option>
                </select>
              </label>
              <div className="space-y-2 text-xs text-text-secondary">
                <p>Severity Scale: <span className="text-text-primary">{severityScale === 'wazuh-level' ? 'Wazuh 4.x rule.level' : 'Text only'}</span></p>
                {supportsWazuhScale && <label className="flex items-center gap-2"><input type="checkbox" className="accent-primary" checked={confirmWazuh} onChange={event => setConfirmWazuh(event.target.checked)} />Confirm Wazuh 4.x numeric rule.level scale</label>}
                <p>Unrecognized severities remain Unknown.</p>
              </div>
            </div>
            <label className="mt-4 flex items-center gap-2 text-sm text-text-secondary"><input type="checkbox" className="accent-primary" checked={config.preserveCustomFields} onChange={event => setConfig({ ...config, preserveCustomFields: event.target.checked })} />Preserve unmapped custom fields</label>
            <p className="mt-2 text-xs text-text-secondary">Original raw values are retained for accepted alerts regardless of this setting.</p>
          </section>

          <section className={panelClass}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-base font-semibold">Field Mapping</h2><p className="mt-1 text-xs text-text-secondary">{Object.values(config.fieldMapping).filter(Boolean).length} / {MAPPABLE_FIELDS.length} mapped fields</p></div>
              <button type="button" className={secondaryButton} onClick={() => changeProfile(config.provider)}>Reset Profile Settings</button>
            </div>
            <p className="mt-3 text-xs text-text-secondary">Required: Timestamp, Rule ID or Rule Name, and Source or Default Source. Review all suggested mappings.</p>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {MAPPABLE_FIELDS.map(field => {
                const check = contentValidation.fields.find(item => item.field === field)
                const conflict = contentValidation.conflictingFields.includes(field)
                const invalid = conflict || check?.status === 'error'
                return (
                  <label key={field} className="min-w-0 space-y-1 text-xs text-text-secondary">
                    {FIELD_LABELS[field]} {field === 'timestamp' && <span className="text-critical">*</span>}
                    <select
                      className={`${inputClass} ${invalid ? 'border-critical' : check?.status === 'warning' ? 'border-high' : ''}`}
                      aria-invalid={invalid || undefined}
                      value={config.fieldMapping[field] ?? ''}
                      onChange={event => changeMapping(field, event.target.value || null)}
                    >
                      <option value="">Not mapped</option>
                      {prepared.parsed.headers.map(header => <option key={header} value={header}>{header}</option>)}
                    </select>
                    {conflict && <span className="block break-words text-critical">This column is assigned to conflicting fields.</span>}
                    {check && <span className={`block break-words ${check.status === 'error' ? 'text-critical' : check.status === 'warning' ? 'text-high' : 'text-text-secondary'}`}>{check.message}</span>}
                  </label>
                )
              })}
            </div>
            <div role="status" className="mt-5 rounded-md border border-border bg-background p-4">
              <div className="flex items-center gap-2 text-sm font-medium">
                {mappingReady && !hasMappingWarnings ? <CheckCircle size={18} className="text-primary" /> : <AlertTriangle size={18} className={mappingReady ? 'text-high' : 'text-critical'} />}
                {!mappingReady ? 'Mapping needs correction' : hasMappingWarnings ? 'Mapping ready for preview — review warnings' : 'Mapping validated successfully'}
              </div>
              <p className="mt-2 text-xs text-text-secondary">Content check: {contentValidation.checkedRows.toLocaleString('en-US')} of {contentValidation.totalRows.toLocaleString('en-US')} parsed records. Field meaning must still be reviewed manually.</p>
              {contentValidation.errors.map(message => <p key={message} className="mt-2 break-words text-xs text-critical">{message}</p>)}
              {contentValidation.warnings.map(message => <p key={message} className="mt-2 break-words text-xs text-high">{message}</p>)}
              {validation.errors.map(message => <p key={message} className="mt-2 break-words text-xs text-critical">{message}</p>)}
              {mappingMessages.actionable.map(message => <p key={message} className="mt-2 break-words text-xs text-high">{message}</p>)}
              {mappingMessages.information.map(message => <p key={message} className="mt-3 flex items-start gap-2 text-xs text-text-secondary"><Info size={15} className="shrink-0 text-primary" />{message}</p>)}
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="button" disabled={!mappingReady || busy} onClick={handlePreview} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{preview ? 'Refresh Preview' : 'Preview Data'}</button>
                <span className="text-xs text-text-secondary">{mappingReady ? 'Normalize and review all records locally.' : 'Correct mapping errors before preview.'}</span>
              </div>
              {previewError && <p role="alert" className="mt-3 break-words text-sm text-critical">{previewError}</p>}
            </div>
          </section>
          {preview && <ImportPreview
            key={preview.dataset?.metadata.id ?? 'empty-preview'}
            result={preview}
            onClose={clearPreview}
            onImport={handleImportDataset}
            isImported={isImported}
            importError={importError}
            canImport={mappingReady && !busy}
          />}
        </>
      )}

      <section className={`${panelClass} flex items-start gap-3`}>
        <ShieldCheck size={22} className="shrink-0 text-primary" />
        <div><h2 className="text-sm font-medium">Local processing</h2><p className="mt-1 text-xs text-text-secondary">Files are read in your browser. No uploads to an external service. Only use approved or synthetic data. Switching modules preserves this draft. Reloading or closing the browser clears it.</p></div>
      </section>
    </div>
  )
}
