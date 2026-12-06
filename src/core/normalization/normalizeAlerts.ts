
import type {
  NormalizedAlert,
} from '../../types/alert'

import type {
  ImportConfig,
  ImportIssue,
  MappableAlertField,
  NormalizationResult,
  ParsedImportData,
  RawRecord,
} from '../../types/import'

import {
  IMPORT_LIMITS,
} from '../import/importConfig'

import {
  getMappedFieldValue,
  validateFieldMapping,
} from '../mapping/fieldMapping'

import {
  getJsonFieldValue,
} from '../parsers/jsonParser'

import {
  normalizeText,
  normalizeTextList,
  normalizeTimestamp,
  normalizeClassification,
  normalizePort,
  normalizeIpAddress,
  normalizeProtocol,
} from './valueNormalizers'

import {
  normalizeProfileSeverity,
} from '../profiles/severityProfiles'

import type {
  SeverityScale,
} from '../profiles/severityProfiles'

import {
  resolveSeverityScale,
} from '../profiles/importProfiles'

// Generate a deterministic rule ID

export function generateStableRuleId(
  source: string,

  ruleName: string,
): string {
  return `generated:${JSON.stringify([
    source,
    ruleName,
  ])}`
}

// Check whether a value is present

function hasValue(
  value: unknown,
): boolean {
  if (
    value === undefined ||
    value === null
  ) {
    return false
  }

  if (typeof value === 'string') {
    return value.trim() !== ''
  }

  return true
}

// Preserve unmapped fields

function extractCustomFields(
  record: RawRecord,

  parsed: ParsedImportData,

  config: ImportConfig,
): Record<string, unknown> | undefined {
  if (!config.preserveCustomFields) {
    return undefined
  }

  const mappedHeaders = new Set(
    Object.values(config.fieldMapping),
  )

  const customFields:
    Record<string, unknown> =
      Object.create(null)

  for (const header of parsed.headers) {
    if (mappedHeaders.has(header)) {
      continue
    }

    let value: unknown

    if (parsed.format === 'json') {
      value = getJsonFieldValue(
        record,
        header,
      )
    } else if (
      Object.prototype.hasOwnProperty.call(
        record,
        header,
      )
    ) {
      value = record[header]
    }

    if (value !== undefined) {
      customFields[header] = value
    }
  }

  return Object.keys(customFields).length > 0
    ? customFields
    : undefined
}

// Main normalization engine

export function normalizeAlerts(
  parsed: ParsedImportData,

  config: ImportConfig,

  datasetId: string,

  severityScale: SeverityScale = 'text',
): NormalizationResult {
  if (!datasetId.trim()) {
    throw new Error(
      'Dataset ID is required.',
    )
  }

  // Validate mapping configuration

  const validation =
    validateFieldMapping(
      config.fieldMapping,
      parsed.headers,
      config.defaultSource,
    )

  if (!validation.isValid) {
    throw new Error(
      validation.errors.join(' '),
    )
  }

  // Numeric Wazuh severity requires an explicit scale
  // and a compatible provider and mapped field.

  if (
    severityScale === 'wazuh-level' &&
    resolveSeverityScale(
      config,
      parsed.format,
    ) !== 'wazuh-level'
  ) {
    throw new Error(
      'Wazuh severity scale requires the Wazuh profile and rule.level mapping.',
    )
  }

  const alerts: NormalizedAlert[] = []

  // Preserve parser diagnostics

  const issues: ImportIssue[] =
    parsed.issues.slice(
      0,
      IMPORT_LIMITS.maxStoredIssues,
    )

  let totalIssues = parsed.totalIssues

  let rejectedRows = parsed.rejectedRows

  function addIssue(
    issue: ImportIssue,
  ): void {
    totalIssues++

    if (
      issues.length <
      IMPORT_LIMITS.maxStoredIssues
    ) {
      issues.push(issue)
    }
  }

  // Process parsed records

  for (const row of parsed.rows) {
    const record = row.data

    const rowNumber = row.rowNumber

    function getValue(
      field: MappableAlertField,
    ): unknown {
      return getMappedFieldValue(
        record,
        config.fieldMapping,
        field,
        parsed.format,
      )
    }

    function getText(
      field: MappableAlertField,
    ): string | undefined {
      return normalizeText(
        getValue(field),
      )
    }

    // Required field: Timestamp

    const rawTimestamp =
      getValue('timestamp')

    const timestamp =
      normalizeTimestamp(
        rawTimestamp,
        config.timestampConfig,
      )

    if (!timestamp) {
      rejectedRows++

      addIssue({
        code: hasValue(rawTimestamp)
          ? 'INVALID_TIMESTAMP'
          : 'MISSING_TIMESTAMP',

        severity: 'error',

        rowNumber,

        field: 'timestamp',

        message:
          'Missing, invalid or ambiguous timestamp.',
      })

      continue
    }

    // Required field: Source

    const source =
      getText('source') ??
      normalizeText(config.defaultSource)

    if (!source) {
      rejectedRows++

      addIssue({
        code: 'MISSING_SOURCE',

        severity: 'error',

        rowNumber,

        field: 'source',

        message:
          'Alert source is missing.',
      })

      continue
    }

    // Required field: Detection Rule

    const originalRuleId =
      getText('ruleId')

    const originalRuleName =
      getText('ruleName')

    if (
      !originalRuleId &&
      !originalRuleName
    ) {
      rejectedRows++

      addIssue({
        code: 'MISSING_RULE',

        severity: 'error',

        rowNumber,

        field: 'ruleName',

        message:
          'Both Rule ID and Rule Name are missing.',
      })

      continue
    }

    const ruleName =
      originalRuleName ??
      originalRuleId!

    const ruleId =
      originalRuleId ??
      generateStableRuleId(
        source,
        ruleName,
      )

    // Severity

    const rawSeverity =
      getValue('severity')

    const severity =
      normalizeProfileSeverity(
        rawSeverity,
        severityScale,
      )

    if (
      hasValue(rawSeverity) &&
      severity === 'Unknown' &&
      normalizeText(rawSeverity)
        ?.toLowerCase() !== 'unknown'
    ) {
      addIssue({
        code: 'UNKNOWN_SEVERITY',

        severity: 'warning',

        rowNumber,

        field: 'severity',

        message:
          'Unrecognized severity. Assigned Unknown.',
      })
    }

    // Source IP

    const rawSourceIp =
      getValue('sourceIp')

    const sourceIp =
      normalizeIpAddress(rawSourceIp)

    if (
      hasValue(rawSourceIp) &&
      sourceIp === undefined
    ) {
      addIssue({
        code: 'INVALID_ROW',

        severity: 'warning',

        rowNumber,

        field: 'sourceIp',

        message:
          'Invalid source IP. Original value preserved in raw data.',
      })
    }

    // Destination IP

    const rawDestinationIp =
      getValue('destinationIp')

    const destinationIp =
      normalizeIpAddress(
        rawDestinationIp,
      )

    if (
      hasValue(rawDestinationIp) &&
      destinationIp === undefined
    ) {
      addIssue({
        code: 'INVALID_ROW',

        severity: 'warning',

        rowNumber,

        field: 'destinationIp',

        message:
          'Invalid destination IP. Original value preserved in raw data.',
      })
    }

    // Source Port

    const rawSourcePort =
      getValue('sourcePort')

    const sourcePort =
      normalizePort(rawSourcePort)

    if (
      hasValue(rawSourcePort) &&
      sourcePort === undefined
    ) {
      addIssue({
        code: 'INVALID_PORT',

        severity: 'warning',

        rowNumber,

        field: 'sourcePort',

        message:
          'Source port is outside the valid range or has an invalid format.',
      })
    }

    // Destination Port

    const rawDestinationPort =
      getValue('destinationPort')

    const destinationPort =
      normalizePort(rawDestinationPort)

    if (
      hasValue(rawDestinationPort) &&
      destinationPort === undefined
    ) {
      addIssue({
        code: 'INVALID_PORT',

        severity: 'warning',

        rowNumber,

        field: 'destinationPort',

        message:
          'Destination port is outside the valid range or has an invalid format.',
      })
    }

    // Analyst Classification

    const rawClassification =
      getValue('classification')

    const classification =
      normalizeClassification(
        rawClassification,
      )

    if (
      hasValue(rawClassification) &&
      classification === 'unknown' &&
      normalizeText(rawClassification)
        ?.toLowerCase() !== 'unknown'
    ) {
      addIssue({
        code: 'INVALID_CLASSIFICATION',

        severity: 'warning',

        rowNumber,

        field: 'classification',

        message:
          'Unrecognized classification. Assigned Unknown.',
      })
    }

    // Build normalized alert

    const alert: NormalizedAlert = {
      id: `${datasetId}:${rowNumber}`,

      originalId:
        getText('originalId'),

      datasetId,

      timestamp,

      ruleId,

      ruleName,

      severity,

      originalSeverity:
        normalizeText(rawSeverity),

      source,

      vendor:
        getText('vendor') ??
        normalizeText(config.defaultVendor),

      product:
        getText('product') ??
        normalizeText(config.defaultProduct),

      sourceIp,

      destinationIp,

      sourcePort,

      destinationPort,

      protocol: normalizeProtocol(
        getValue('protocol'),
      ),

      username:
        getText('username'),

      hostname:
        getText('hostname'),

      category:
        getText('category'),

      action:
        getText('action'),

      message:
        getText('message'),

      eventId:
        getText('eventId'),

      mitreTactic:
        normalizeTextList(
          getValue('mitreTactic'),
        ),

      mitreTechnique:
        normalizeTextList(
          getValue('mitreTechnique'),
        ),

      classification,

      customFields:
        extractCustomFields(
          record,
          parsed,
          config,
        ),

      raw: record,
    }

    alerts.push(alert)
  }

  // Sort records chronologically

  alerts.sort(
    (a, b) =>
      Date.parse(a.timestamp) -
      Date.parse(b.timestamp),
  )

  return {
    alerts,

    totalRows: parsed.totalRows,

    acceptedRows: alerts.length,

    rejectedRows,

    issues,

    totalIssues,
  }
}
