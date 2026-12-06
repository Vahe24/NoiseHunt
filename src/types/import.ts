
import type {
  Dataset,
  SIEMProvider,
} from './dataset'

import type {
  NormalizedAlert,
} from './alert'

// Supported file formats

export type ImportFormat =
  | 'csv'
  | 'json'

// Import workflow stages

export type ImportStage =
  | 'idle'
  | 'reading'
  | 'parsing'
  | 'detecting-profile'
  | 'mapping'
  | 'normalizing'
  | 'validating'
  | 'completed'
  | 'failed'

// Raw imported record

export type RawRecord =
  Record<string, unknown>

export interface ParsedRow {
  rowNumber: number

  data: RawRecord
}

// Import diagnostics

export type ImportIssueSeverity =
  | 'warning'
  | 'error'

export type ImportIssueCode =
  | 'EMPTY_FILE'
  | 'INVALID_FORMAT'
  | 'INVALID_ROW'
  | 'MISSING_FIELD'
  | 'DUPLICATE_HEADER'
  | 'MISSING_TIMESTAMP'
  | 'INVALID_TIMESTAMP'
  | 'MISSING_RULE'
  | 'MISSING_SOURCE'
  | 'UNKNOWN_SEVERITY'
  | 'INVALID_PORT'
  | 'INVALID_CLASSIFICATION'
  | 'LIMIT_EXCEEDED'
  | 'PARSE_ERROR'

export interface ImportIssue {
  code: ImportIssueCode

  severity: ImportIssueSeverity

  rowNumber?: number

  field?: string

  message: string
}

// Parser result

export interface ParsedImportData {
  format: ImportFormat

  fileName: string
  fileSize: number

  headers: string[]

  rows: ParsedRow[]

  totalRows: number

  rejectedRows: number

  issues: ImportIssue[]

  totalIssues: number
}

// Fields supported by the mapping engine

export type MappableAlertField =
  | 'originalId'
  | 'timestamp'
  | 'ruleId'
  | 'ruleName'
  | 'severity'
  | 'source'
  | 'vendor'
  | 'product'
  | 'sourceIp'
  | 'destinationIp'
  | 'sourcePort'
  | 'destinationPort'
  | 'protocol'
  | 'username'
  | 'hostname'
  | 'category'
  | 'action'
  | 'message'
  | 'eventId'
  | 'mitreTactic'
  | 'mitreTechnique'
  | 'classification'

// Example:
// sourceIp -> "Src IP"
// ruleName -> "Alert Name"

export type FieldMapping = Partial<
  Record<MappableAlertField, string>
>

// Timestamp interpretation

export type ImportTimestampFormat =
  | 'iso'
  | 'unix-seconds'
  | 'unix-milliseconds'
  | 'auto'

export interface ImportTimestampConfig {
  format: ImportTimestampFormat

  missingTimezone:
    | 'reject'
    | 'assume-utc'
}

// Import profile

export interface ImportProfile {
  id: string

  name: string

  description?: string

  provider: SIEMProvider

  fieldMapping: FieldMapping

  timestampConfig: ImportTimestampConfig

  defaultSource?: string

  defaultVendor?: string

  defaultProduct?: string

  isBuiltIn: boolean
}

// Profile detection result

export interface ProfileMatch {
  profile: ImportProfile

  confidence: number

  matchedFields: string[]

  missingFields: string[]
}

// Import configuration

export interface ImportConfig {
  datasetName: string

  provider: SIEMProvider

  fieldMapping: FieldMapping

  timestampConfig: ImportTimestampConfig

  defaultSource?: string

  defaultVendor?: string

  defaultProduct?: string

  preserveCustomFields: boolean
}

// Normalization result

export interface NormalizationResult {
  alerts: NormalizedAlert[]

  totalRows: number

  acceptedRows: number

  rejectedRows: number

  issues: ImportIssue[]

  totalIssues: number
}

// Import progress

export interface ImportProgress {
  stage: ImportStage

  processedRows: number

  totalRows: number

  percentage: number

  message: string
}

// Final import result

export interface ImportResult {
  success: boolean

  dataset: Dataset | null

  totalRows: number

  importedAlerts: number

  rejectedRows: number

  issues: ImportIssue[]

  totalIssues: number

  durationMs: number
}
