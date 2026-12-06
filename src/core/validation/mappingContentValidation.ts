import type {
  ImportConfig,
  MappableAlertField,
  ParsedImportData,
} from '../../types/import'
import { getMappedFieldValue } from '../mapping/fieldMapping'
import {
  normalizeClassification,
  normalizeIpAddress,
  normalizePort,
  normalizeText,
  normalizeTimestamp,
} from '../normalization/valueNormalizers'
import { normalizeProfileSeverity } from '../profiles/severityProfiles'
import type { SeverityScale } from '../profiles/severityProfiles'

export const MAPPING_SAMPLE_LIMIT = 1000

type TypedField =
  | 'timestamp'
  | 'severity'
  | 'classification'
  | 'sourceIp'
  | 'destinationIp'
  | 'sourcePort'
  | 'destinationPort'

const TYPED_FIELDS: readonly TypedField[] = [
  'timestamp', 'severity', 'classification',
  'sourceIp', 'destinationIp', 'sourcePort', 'destinationPort',
]

export interface MappingFieldCheck {
  field: TypedField
  header: string
  present: number
  missing: number
  invalid: number
  status: 'valid' | 'warning' | 'error'
  message: string
}

export interface MappingContentValidation {
  checkedRows: number
  totalRows: number
  fields: MappingFieldCheck[]
  errors: string[]
  warnings: string[]
  conflictingFields: MappableAlertField[]
  isValid: boolean
}

function isPresent(value: unknown): boolean {
  return value !== undefined && value !== null &&
    (typeof value !== 'string' || value.trim() !== '')
}

function isValidValue(
  field: TypedField,
  value: unknown,
  config: ImportConfig,
  scale: SeverityScale,
): boolean {
  switch (field) {
    case 'timestamp':
      return normalizeTimestamp(value, config.timestampConfig) !== null
    case 'severity':
      // Explicit Unknown is allowed; unrecognized vendor values are warnings.
      return normalizeProfileSeverity(value, scale) !== 'Unknown' ||
        normalizeText(value)?.toLowerCase() === 'unknown'
    case 'classification':
      return normalizeClassification(value) !== 'unknown' ||
        normalizeText(value)?.toLowerCase() === 'unknown'
    case 'sourceIp':
    case 'destinationIp':
      return normalizeIpAddress(value) !== undefined
    case 'sourcePort':
    case 'destinationPort':
      return normalizePort(value) !== undefined
  }
}

// Check a bounded sample across the file. Full row validation happens during normalization.
export function validateMappingContent(
  parsed: ParsedImportData,
  config: ImportConfig,
  scale: SeverityScale = 'text',
): MappingContentValidation {
  const totalRows = parsed.rows.length
  const checkedRows = Math.min(totalRows, MAPPING_SAMPLE_LIMIT)
  const sample = Array.from({ length: checkedRows }, (_, index) =>
    parsed.rows[Math.floor(index * totalRows / checkedRows)]!,
  )
  const fields: MappingFieldCheck[] = []
  const errors: string[] = []
  const warnings: string[] = []
  const conflictingFields = new Set<MappableAlertField>()
  const assignments = new Map<string, MappableAlertField[]>()

  for (const [field, header] of Object.entries(config.fieldMapping)) {
    if (!header) continue
    const assigned = assignments.get(header) ?? []
    assigned.push(field as MappableAlertField)
    assignments.set(header, assigned)
  }

  for (const [header, assigned] of assignments) {
    if (assigned.length < 2) continue
    // An export may deliberately use the same identifier for ID and display name.
    if (assigned.length === 2 && assigned.includes('ruleId') && assigned.includes('ruleName')) {
      warnings.push(`Column "${header}" is used for both Rule ID and Rule Name. Confirm this is intentional.`)
      continue
    }
    assigned.forEach(field => conflictingFields.add(field))
    errors.push(`Column "${header}" is assigned to multiple fields: ${assigned.join(', ')}. Assign distinct columns or remove the extra mapping.`)
  }

  if (checkedRows === 0) {
    errors.push('No parsed records are available for mapping validation.')
  }

  for (const field of TYPED_FIELDS) {
    const header = config.fieldMapping[field]
    if (!header || checkedRows === 0) continue
    let present = 0
    let invalid = 0
    for (const row of sample) {
      const value = getMappedFieldValue(row.data, config.fieldMapping, field, parsed.format)
      if (!isPresent(value)) continue
      present++
      if (!isValidValue(field, value, config, scale)) invalid++
    }
    const missing = checkedRows - present
    let status: MappingFieldCheck['status'] = 'valid'
    let message = `${present}/${checkedRows} sampled records contain a recognized value.`
    if (present === 0) {
      status = field === 'timestamp' ? 'error' : 'warning'
      message = `No populated values in ${checkedRows} sampled records.`
    } else if (invalid === present && field !== 'severity') {
      status = 'error'
      message = `All ${present} populated sampled values are invalid for ${field}. Check the selected column or format.`
    } else if (invalid > 0 || missing > 0) {
      status = 'warning'
      message = `${invalid}/${present} populated sampled values are unrecognized or invalid; ${missing} missing.`
      if (field === 'severity' && invalid > 0) {
        message += ' Unrecognized severity remains Unknown. Verify the source scale.'
      }
      if (field === 'timestamp') {
        message += ' Invalid or missing timestamps will be rejected during normalization.'
      }
    }
    fields.push({ field, header, present, missing, invalid, status, message })
    if (status === 'error') errors.push(`${field}: ${message}`)
    if (status === 'warning') warnings.push(`${field}: ${message}`)
  }

  // Required rule/source may be spread across alternative fields or supplied by a fallback.
  if (checkedRows > 0) {
    let missingRule = 0
    let missingSource = 0
    for (const row of sample) {
      const text = (field: MappableAlertField) => normalizeText(
        getMappedFieldValue(row.data, config.fieldMapping, field, parsed.format),
      )
      if (!text('ruleId') && !text('ruleName')) missingRule++
      if (!text('source') && !normalizeText(config.defaultSource)) missingSource++
    }
    for (const [label, count] of [['Rule ID or Rule Name', missingRule], ['Source or Default Source', missingSource]] as const) {
      if (count === checkedRows) errors.push(`${label} is missing in every sampled record.`)
      else if (count > 0) warnings.push(`${label} is missing in ${count}/${checkedRows} sampled records; those records may be rejected.`)
    }
  }

  return {
    checkedRows, totalRows, fields, errors, warnings,
    conflictingFields: [...conflictingFields],
    isValid: errors.length === 0,
  }
}
