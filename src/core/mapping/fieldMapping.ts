
import type {
  FieldMapping,
  ImportFormat,
  MappableAlertField,
  RawRecord,
} from '../../types/import'

import {
  FIELD_ALIASES,
  MAPPABLE_FIELDS,
} from './fieldAliases'

import {
  getJsonFieldValue,
} from '../parsers/jsonParser'

export interface FieldMappingSuggestion {
  field: MappableAlertField

  candidates: string[]

  selectedHeader: string | null

  status:
    | 'matched'
    | 'ambiguous'
    | 'unmapped'
}

export interface FieldMappingResult {
  mapping: FieldMapping

  suggestions: FieldMappingSuggestion[]

  matchedFields: number

  ambiguousFields: number

  unmappedFields: number

  coverage: number
}

export interface MappingValidationResult {
  isValid: boolean

  errors: string[]

  warnings: string[]
}

// Normalize header names for comparison

export function normalizeFieldName(
  value: string,
): string {
  return value
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
}

// Convert JSON Pointer into a comparable name

function normalizeHeader(
  header: string,
  format: ImportFormat,
): string {
  if (
    format === 'json' &&
    header.startsWith('/')
  ) {
    const segments = header
      .slice(1)
      .split('/')
      .map((segment) =>
        segment
          .replace(/~1/g, '/')
          .replace(/~0/g, '~'),
      )

    return normalizeFieldName(
      segments.join('.'),
    )
  }

  return normalizeFieldName(header)
}

// Automatic field mapping

export function suggestFieldMapping(
  headers: readonly string[],

  format: ImportFormat,
): FieldMappingResult {
  const mapping: FieldMapping = {}

  const suggestions:
    FieldMappingSuggestion[] = []

  const normalizedHeaders = [
    ...new Set(headers),
  ].map((header) => ({
    original: header,

    normalized: normalizeHeader(
      header,
      format,
    ),
  }))

  // Find all possible matches

  for (const field of MAPPABLE_FIELDS) {
    const aliases = new Set(
      FIELD_ALIASES[field].map(
        normalizeFieldName,
      ),
    )

    const candidates = normalizedHeaders
      .filter(
        (header) =>
          header.normalized !== '' &&
          aliases.has(header.normalized),
      )
      .map(
        (header) => header.original,
      )

    let status:
      FieldMappingSuggestion['status'] =
        'unmapped'

    let selectedHeader: string | null =
      null

    if (candidates.length === 1) {
      status = 'matched'

      selectedHeader = candidates[0]!
    } else if (candidates.length > 1) {
      status = 'ambiguous'
    }

    suggestions.push({
      field,
      candidates,
      selectedHeader,
      status,
    })
  }

  // Detect headers suggested for multiple fields

  const headerUsage =
    new Map<string, number>()

  for (const suggestion of suggestions) {
    for (const header of suggestion.candidates) {
      headerUsage.set(
        header,
        (headerUsage.get(header) ?? 0) + 1,
      )
    }
  }

  // Only apply unambiguous matches

  for (const suggestion of suggestions) {
    const header =
      suggestion.selectedHeader

    if (header === null) {
      continue
    }

    if (
      (headerUsage.get(header) ?? 0) > 1
    ) {
      suggestion.status = 'ambiguous'

      suggestion.selectedHeader = null

      continue
    }

    mapping[suggestion.field] = header
  }

  const matchedFields = suggestions.filter(
    (item) => item.status === 'matched',
  ).length

  const ambiguousFields = suggestions.filter(
    (item) => item.status === 'ambiguous',
  ).length

  const unmappedFields = suggestions.filter(
    (item) => item.status === 'unmapped',
  ).length

  return {
    mapping,

    suggestions,

    matchedFields,

    ambiguousFields,

    unmappedFields,

    coverage: Number(
      (
        (matchedFields /
          MAPPABLE_FIELDS.length) *
        100
      ).toFixed(2),
    ),
  }
}

// Manual field assignment

export function updateFieldMapping(
  mapping: FieldMapping,

  field: MappableAlertField,

  header: string | null,

  headers: readonly string[],
): FieldMapping {
  const updated = {
    ...mapping,
  }

  if (header === null) {
    delete updated[field]

    return updated
  }

  if (!headers.includes(header)) {
    throw new Error(
      `Unknown source field: ${header}`,
    )
  }

  updated[field] = header

  return updated
}

// Validate mapping before normalization

export function validateFieldMapping(
  mapping: FieldMapping,

  headers: readonly string[],

  defaultSource?: string,
): MappingValidationResult {
  const errors: string[] = []

  const warnings: string[] = []

  const availableHeaders =
    new Set(headers)

  const supportedFields = new Set<string>(
    MAPPABLE_FIELDS,
  )

  const usedHeaders = new Map<
    string,
    string[]
  >()

  for (
    const [field, header]
    of Object.entries(mapping)
  ) {
    if (!supportedFields.has(field)) {
      errors.push(
        `Unsupported mapping field: ${field}`,
      )

      continue
    }

    if (
      typeof header !== 'string' ||
      !availableHeaders.has(header)
    ) {
      errors.push(
        `Invalid mapping for ${field}.`,
      )

      continue
    }

    const assignedFields =
      usedHeaders.get(header) ?? []

    assignedFields.push(field)

    usedHeaders.set(
      header,
      assignedFields,
    )
  }

  // Required fields

  if (!mapping.timestamp) {
    errors.push(
      'Timestamp mapping is required.',
    )
  }

  if (
    !mapping.ruleId &&
    !mapping.ruleName
  ) {
    errors.push(
      'Map at least Rule ID or Rule Name.',
    )
  }

  if (
    !mapping.source &&
    !defaultSource?.trim()
  ) {
    errors.push(
      'Map Source or configure a default source.',
    )
  }

  // Optional fields

  if (!mapping.severity) {
    warnings.push(
      'Severity is not mapped. Alerts will use Unknown severity.',
    )
  }

  if (!mapping.ruleId) {
    warnings.push(
      'Rule ID is not mapped. A stable ID will be generated.',
    )
  }

  if (!mapping.classification) {
    warnings.push(
      'Classification is not mapped. TP/FP analytics will be unavailable.',
    )
  }

  // Warn about reused source columns

  for (
    const [header, fields]
    of usedHeaders
  ) {
    if (fields.length > 1) {
      warnings.push(
        `Source field "${header}" is assigned to multiple fields: ${fields.join(', ')}.`,
      )
    }
  }

  return {
    isValid: errors.length === 0,

    errors,

    warnings,
  }
}

// Read a mapped value from a raw record

export function getMappedFieldValue(
  record: RawRecord,

  mapping: FieldMapping,

  field: MappableAlertField,

  format: ImportFormat,
): unknown {
  const header = mapping[field]

  if (!header) {
    return undefined
  }

  // JSON uses JSON Pointer paths

  if (format === 'json') {
    return getJsonFieldValue(
      record,
      header,
    )
  }

  // CSV uses original column names

  if (
    !Object.prototype.hasOwnProperty.call(
      record,
      header,
    )
  ) {
    return undefined
  }

  return record[header]
}
