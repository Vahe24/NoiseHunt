import type { NormalizationResult } from '../../types/import'
import type { DataQualityReport, FieldCompleteness, QualityField } from '../../types/dataQuality'

export const QUALITY_FIELDS: readonly QualityField[] = [
  'originalSeverity',
  'sourceIp',
  'destinationIp',
  'username',
  'hostname',
  'sourcePort',
  'destinationPort',
  'protocol',
  'eventId',
  'action',
  'category',
]

function percent(count: number, total: number): number | null {
  return total > 0 ? Number((count / total * 100).toFixed(2)) : null
}

function isPresent(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().length > 0
  if (typeof value === 'number') return Number.isFinite(value)
  return value !== null && value !== undefined
}

// Completeness only. This does not measure detection effectiveness.
export function calculateDataQuality(
  result: NormalizationResult,
  expectedFields: readonly QualityField[] = [],
): DataQualityReport {
  const alerts = result.alerts
  const count = alerts.length
  if (
    !Number.isSafeInteger(result.totalRows) || result.totalRows < 0 ||
    !Number.isSafeInteger(result.rejectedRows) || result.rejectedRows < 0 ||
    result.acceptedRows !== count ||
    count + result.rejectedRows !== result.totalRows ||
    !Number.isSafeInteger(result.totalIssues) || result.totalIssues < result.issues.length
  ) {
    throw new Error('Import record or diagnostic counts are inconsistent.')
  }

  const selectedFields = [...new Set(expectedFields)]
  for (const field of selectedFields) {
    if (!QUALITY_FIELDS.includes(field)) {
      throw new Error(`Unsupported quality field: ${field}`)
    }
  }

  const counts = new Map<QualityField, number>()
  const ids = new Set<string>()
  let duplicateAlertIds = 0
  let knownSeverity = 0
  let classified = 0

  for (const alert of alerts) {
    if (ids.has(alert.id)) duplicateAlertIds++
    ids.add(alert.id)

    if (['Critical', 'High', 'Medium', 'Low', 'Info'].includes(alert.severity)) knownSeverity++
    if (['true_positive', 'false_positive', 'benign_positive'].includes(alert.classification)) classified++

    for (const field of QUALITY_FIELDS) {
      if (isPresent(alert[field])) {
        counts.set(field, (counts.get(field) ?? 0) + 1)
      }
    }
  }

  const fields: FieldCompleteness[] = QUALITY_FIELDS.map(field => {
    const present = counts.get(field) ?? 0
    return { field, present, missing: count - present, percentage: percent(present, count) }
  })

  const selectedPresent = selectedFields.reduce((sum, field) => sum + (counts.get(field) ?? 0), 0)
  const acceptanceRate = percent(count, result.totalRows)
  const knownSeverityRate = percent(knownSeverity, count)
  const selectedFieldCoverage = percent(selectedPresent, count * selectedFields.length)

  // Weights: accepted records 60%, known severity 25%, expected fields 15%.
  // Renormalize weights when no expected fields were selected.
  const score = result.totalRows === 0 ? null : count === 0 ? 0 : Number((
    ((acceptanceRate ?? 0) * 60 + (knownSeverityRate ?? 0) * 25 +
      (selectedFieldCoverage ?? 0) * 15) /
    (selectedFieldCoverage === null ? 85 : 100)
  ).toFixed(2))

  return {
    totalRows: result.totalRows,
    acceptedRows: count,
    rejectedRows: result.rejectedRows,
    acceptanceRate,
    knownSeverityRate,
    classificationCoverage: percent(classified, count),
    selectedFieldCoverage,
    score,
    fields,
    selectedFields,
    totalIssues: result.totalIssues,
    storedIssueCount: result.issues.length,
    omittedIssueCount: result.totalIssues - result.issues.length,
    duplicateAlertIds,
  }
}
