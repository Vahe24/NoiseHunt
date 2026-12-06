import type { Dataset } from '../../types/dataset'
import type { ImportConfig, ImportProgress, ImportStage, NormalizationResult } from '../../types/import'
import type { PreparedImport, QualityField, ValidatedImportResult } from '../../types/dataQuality'
import { validateImportFile } from './importConfig'
import { parseCsvFile } from '../parsers/csvParser'
import type { CsvParserOptions } from '../parsers/csvParser'
import { parseJsonFile } from '../parsers/jsonParser'
import type { JsonParserOptions } from '../parsers/jsonParser'
import { buildImportProfile, detectImportProfiles } from '../profiles/importProfiles'
import type { SeverityScale } from '../profiles/severityProfiles'
import { normalizeAlerts } from '../normalization/normalizeAlerts'
import { calculateDataQuality } from '../validation/dataQuality'

export type ImportProgressListener = (progress: ImportProgress) => void

export interface PrepareImportOptions {
  csv?: CsvParserOptions
  json?: JsonParserOptions
  onProgress?: ImportProgressListener
}

export interface ExecuteImportOptions {
  severityScale?: SeverityScale
  expectedFields?: readonly QualityField[]
  datasetId?: string
  onProgress?: ImportProgressListener
}

function report(
  listener: ImportProgressListener | undefined,
  stage: ImportStage,
  percentage: number,
  message: string,
  processedRows = 0,
  totalRows = 0,
): void {
  listener?.({ stage, percentage, message, processedRows, totalRows })
}

// Read and inspect the file, but do not create or store any dataset.
export async function prepareImport(
  file: File,
  options: PrepareImportOptions = {},
): Promise<PreparedImport> {
  const startedAt = performance.now()
  try {
    report(options.onProgress, 'reading', 0, 'Validating selected file.')
    const format = validateImportFile(file)
    report(options.onProgress, 'parsing', 10, 'Reading and parsing file locally.')
    const parsed = format === 'csv'
      ? await parseCsvFile(file, options.csv)
      : await parseJsonFile(file, options.json)

    report(options.onProgress, 'detecting-profile', 30, 'Analyzing available fields.', parsed.totalRows, parsed.totalRows)
    const suggestedProfiles = detectImportProfiles(parsed)
    const genericProfile = buildImportProfile(parsed, 'generic')
    report(options.onProgress, 'mapping', 40, 'Review the profile and field mapping.', parsed.totalRows, parsed.totalRows)
    return { parsed, suggestedProfiles, genericProfile, preparationDurationMs: performance.now() - startedAt }
  } catch (error) {
    report(options.onProgress, 'failed', 0, error instanceof Error ? error.message : 'File preparation failed.')
    throw error
  }
}

function createDataset(
  prepared: PreparedImport,
  normalized: NormalizationResult,
  config: ImportConfig,
  datasetId: string,
): Dataset {
  const now = new Date().toISOString()
  let earliest = Infinity
  let latest = -Infinity
  const ids = new Set<string>()

  for (const alert of normalized.alerts) {
    if (alert.datasetId !== datasetId || !alert.id.trim() || ids.has(alert.id)) {
      throw new Error('Invalid or duplicate normalized alert identifier.')
    }
    ids.add(alert.id)
    const timestamp = Date.parse(alert.timestamp)
    if (!Number.isFinite(timestamp)) throw new Error('Invalid normalized timestamp.')
    earliest = Math.min(earliest, timestamp)
    latest = Math.max(latest, timestamp)
  }

  return {
    metadata: {
      id: datasetId,
      name: config.datasetName.trim() || prepared.parsed.fileName,
      format: prepared.parsed.format,
      provider: config.provider,
      fileName: prepared.parsed.fileName,
      fileSize: prepared.parsed.fileSize,
      createdAt: now,
      updatedAt: now,
      startTime: Number.isFinite(earliest) ? new Date(earliest).toISOString() : null,
      endTime: Number.isFinite(latest) ? new Date(latest).toISOString() : null,
      totalAlerts: normalized.alerts.length,
      rejectedRows: normalized.rejectedRows,
      isDemo: false,
    },
    alerts: normalized.alerts,
  }
}

// Execute only after user review. Store integration belongs to the UI layer.
export function executeImport(
  prepared: PreparedImport,
  config: ImportConfig,
  options: ExecuteImportOptions = {},
): ValidatedImportResult {
  const startedAt = performance.now()
  const totalRows = prepared.parsed.totalRows
  try {
    const datasetId = options.datasetId ?? globalThis.crypto.randomUUID()
    if (!datasetId.trim()) throw new Error('Dataset ID is required.')
    report(options.onProgress, 'normalizing', 50, 'Normalizing alert records.', 0, totalRows)
    const normalized = normalizeAlerts(
      prepared.parsed,
      config,
      datasetId,
      options.severityScale ?? 'text',
    )
    report(options.onProgress, 'validating', 85, 'Checking data quality.', totalRows, totalRows)
    const quality = calculateDataQuality(normalized, options.expectedFields)
    if (quality.duplicateAlertIds > 0) throw new Error('Duplicate internal alert identifiers detected.')

    const dataset = normalized.alerts.length > 0
      ? createDataset(prepared, normalized, config, datasetId)
      : null

    report(options.onProgress, dataset ? 'completed' : 'failed', 100,
      dataset ? 'Dataset ready for import.' : 'No valid alerts remain after normalization.', totalRows, totalRows)

    return {
      success: dataset !== null,
      dataset,
      totalRows,
      importedAlerts: normalized.acceptedRows,
      rejectedRows: normalized.rejectedRows,
      issues: normalized.issues,
      totalIssues: normalized.totalIssues,
      durationMs: prepared.preparationDurationMs + performance.now() - startedAt,
      quality,
    }
  } catch (error) {
    report(options.onProgress, 'failed', 0, error instanceof Error ? error.message : 'Import failed.', 0, totalRows)
    throw error
  }
}
