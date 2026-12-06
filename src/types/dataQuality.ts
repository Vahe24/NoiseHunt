import type { ImportResult, ParsedImportData, ProfileMatch, ImportProfile } from './import'

export type QualityField =
  | 'originalSeverity'
  | 'sourceIp'
  | 'destinationIp'
  | 'username'
  | 'hostname'
  | 'sourcePort'
  | 'destinationPort'
  | 'protocol'
  | 'eventId'
  | 'action'
  | 'category'

export interface FieldCompleteness {
  field: QualityField
  present: number
  missing: number
  percentage: number | null
}

export interface DataQualityReport {
  totalRows: number
  acceptedRows: number
  rejectedRows: number
  acceptanceRate: number | null
  knownSeverityRate: number | null
  classificationCoverage: number | null
  selectedFieldCoverage: number | null
  score: number | null
  fields: FieldCompleteness[]
  selectedFields: QualityField[]
  totalIssues: number
  storedIssueCount: number
  omittedIssueCount: number
  duplicateAlertIds: number
}

export interface PreparedImport {
  parsed: ParsedImportData
  suggestedProfiles: ProfileMatch[]
  genericProfile: ImportProfile
  preparationDurationMs: number
}

export interface ValidatedImportResult extends ImportResult {
  quality: DataQualityReport
}

