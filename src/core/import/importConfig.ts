
import type {
  ImportFormat,
  ImportTimestampConfig,
} from '../../types/import'

export const IMPORT_LIMITS = {
  maxFileSize: 50 * 1024 * 1024,

  maxRows: 100_000,

  maxColumns: 500,

  maxJsonDepth: 32,

  previewRows: 100,

  maxStoredIssues: 1000,
} as const

export const SUPPORTED_IMPORT_FORMATS:
  readonly ImportFormat[] = [
    'csv',
    'json',
  ]

export const SUPPORTED_FILE_EXTENSIONS = [
  '.csv',
  '.json',
  '.ndjson',
  '.jsonl',
] as const

export const SUPPORTED_MIME_TYPES = [
  'text/csv',
  'application/csv',
  'application/json',
  'application/x-ndjson',
  'application/jsonl',
  'text/plain',
  'application/octet-stream',
] as const

export const DEFAULT_TIMESTAMP_CONFIG:
  ImportTimestampConfig = {

    format: 'auto',

    missingTimezone: 'reject',
  }

export function getImportFormat(
  fileName: string,
): ImportFormat | null {
  const normalizedName =
    fileName.trim().toLowerCase()

  if (normalizedName.endsWith('.csv')) {
    return 'csv'
  }

  if (
    normalizedName.endsWith('.json') ||
    normalizedName.endsWith('.ndjson') ||
    normalizedName.endsWith('.jsonl')
  ) {
    return 'json'
  }

  return null
}

export function formatFileSize(
  bytes: number,
): string {
  if (
    !Number.isFinite(bytes) ||
    bytes < 0
  ) {
    return 'Unknown'
  }

  if (bytes < 1024) {
    return `${bytes} B`
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  if (bytes < 1024 * 1024 * 1024) {
    return `${
      (bytes / (1024 * 1024)).toFixed(1)
    } MB`
  }

  return `${
    (bytes / (1024 * 1024 * 1024)).toFixed(1)
  } GB`
}

export function validateImportFile(
  file: File,
): ImportFormat {
  const format = getImportFormat(file.name)

  if (!format) {
    throw new Error(
      'Unsupported file format. Use CSV, JSON, NDJSON or JSONL.',
    )
  }

  if (file.size === 0) {
    throw new Error(
      'The selected file is empty.',
    )
  }

  if (
    file.size > IMPORT_LIMITS.maxFileSize
  ) {
    throw new Error(
      `File size exceeds the ${
        formatFileSize(
          IMPORT_LIMITS.maxFileSize,
        )
      } import limit.`,
    )
  }

  return format
}
