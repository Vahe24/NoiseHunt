import type { ImportConfig } from '../../types/import'
import type { PreparedImport, ValidatedImportResult } from '../../types/dataQuality'
import type { ExecuteImportOptions } from './importPipeline'
import { executeImport } from './importPipeline'
import { validateFieldMapping } from '../mapping/fieldMapping'
import { validateMappingContent } from '../validation/mappingContentValidation'

// Missing classification is a capability notice, not a mapping error or warning.
export function splitMappingWarnings(warnings: readonly string[]) {
  const actionable: string[] = []
  const information: string[] = []
  for (const message of warnings) {
    if (message === 'Classification is not mapped. TP/FP analytics will be unavailable.') {
      information.push('Optional classification data unavailable. TP/FP analytics will be unavailable; other analytics are not affected.')
    } else if (!message.includes('assigned to multiple fields')) {
      // The content validator reports conflicting assignments separately.
      actionable.push(message)
    }
  }
  return { actionable, information }
}

// Preview performs full normalization but never writes to the dataset store.
export function createImportPreview(
  prepared: PreparedImport,
  config: ImportConfig,
  options: ExecuteImportOptions = {},
): ValidatedImportResult {
  const mapping = validateFieldMapping(config.fieldMapping, prepared.parsed.headers, config.defaultSource)
  const content = validateMappingContent(prepared.parsed, config, options.severityScale ?? 'text')
  const errors = [...mapping.errors, ...content.errors]
  if (!mapping.isValid || !content.isValid) {
    throw new Error(errors.join(' ') || 'Mapping needs correction.')
  }
  return executeImport(prepared, config, options)
}
