import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Copy, X } from 'lucide-react'
import type { NormalizedAlert } from '../../types/alert'
import { getAlertEventViews } from '../../core/analytics/alertEventDetails'

interface AlertEventDetailsProps {
  alert: NormalizedAlert
  onClose: () => void
}

function EventJson({ title, description, value }: { title: string; description: string; value: string | null }) {
  const [copyStatus, setCopyStatus] = useState('')

  async function handleCopy() {
    if (value === null) return
    try {
      await navigator.clipboard.writeText(value)
      setCopyStatus('Copied')
    } catch {
      setCopyStatus('Copy unavailable. Select the JSON and copy manually.')
    }
  }

  return (
    <section className="min-w-0 rounded-md border border-border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        <button
          type="button"
          disabled={value === null}
          onClick={handleCopy}
          aria-label={`Copy ${title} JSON`}
          className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border px-2 py-1.5 text-xs text-text-secondary hover:text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Copy size={13} /> Copy JSON
        </button>
      </div>
      <p className="mt-2 text-xs text-text-secondary">{description}</p>
      {value === null ? (
        <p className="mt-3 text-sm text-text-secondary">This record could not be serialized as JSON.</p>
      ) : (
        <pre tabIndex={0} aria-label={`${title} JSON`} className="mt-3 max-h-[50vh] min-w-0 overflow-auto whitespace-pre-wrap break-all rounded-md border border-border p-3 font-mono text-xs leading-relaxed text-text-primary focus-visible:outline-2 focus-visible:outline-primary">{value}</pre>
      )}
      <p role="status" className="mt-1 min-h-4 text-xs text-text-secondary">{copyStatus}</p>
    </section>
  )
}

export default function AlertEventDetails({ alert, onClose }: AlertEventDetailsProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const views = useMemo(() => getAlertEventViews(alert), [alert])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%_-_2rem)] max-w-6xl overflow-y-auto rounded-md border border-border bg-surface p-0 text-text-primary shadow-xl backdrop:bg-black/60"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border p-5">
        <div className="min-w-0">
          <h2 id={titleId} className="text-base font-semibold">Alert Event Details</h2>
          <p className="mt-2 break-words text-sm font-medium">{alert.ruleName}</p>
          <p className="mt-1 break-all text-xs text-text-secondary">{alert.source} · {alert.severity} · {alert.timestamp}</p>
          <p className="mt-2 break-all font-mono text-xs text-text-secondary">Alert ID: {alert.id}</p>
          {alert.originalId !== undefined && <p className="mt-1 break-all font-mono text-xs text-text-secondary">Original ID: {alert.originalId}</p>}
        </div>
        <button type="button" autoFocus onClick={onClose} aria-label="Close alert event details" className="shrink-0 cursor-pointer rounded-md border border-border p-2 text-text-secondary hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"><X size={16} /></button>
      </div>
      <div className="space-y-3 p-5">
        <p className="text-xs text-text-secondary">Read-only inspection. Raw data is the parsed source record, not a byte-for-byte copy of the original file. Copy only when appropriate for your organization's data handling policy.</p>
        <div className="grid min-w-0 gap-3 lg:grid-cols-2">
          <EventJson key={`${alert.id}:raw`} title="Raw Record" description="Original field names and values as retained by the import parser (synthetic for demo alerts)." value={views.raw} />
          <EventJson key={`${alert.id}:normalized`} title="Normalized Alert" description="NoiseHunt fields, including custom fields when present. Unavailable optional fields are omitted; the raw record is shown separately." value={views.normalized} />
        </div>
      </div>
    </dialog>
  )
}
