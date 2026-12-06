import type { SIEMProvider } from '../../types/dataset'
import type {
  ImportProfile, ImportConfig, ParsedImportData, FieldMapping,
  ProfileMatch, MappableAlertField,
} from '../../types/import'
import { DEFAULT_TIMESTAMP_CONFIG } from '../import/importConfig'
import { suggestFieldMapping, normalizeFieldName } from '../mapping/fieldMapping'
import type { SeverityScale } from './severityProfiles'

type Vendor = Exclude<SIEMProvider, 'generic'>

type ProfileDefinition = {
  provider: Vendor
  name: string
  defaultSource: string
  // Each group is a set of alternative header names.
  signatures: readonly (readonly string[])[]
  overrides: Partial<Record<MappableAlertField, readonly string[]>>
}

const DEFINITIONS: readonly ProfileDefinition[] = [
  {
    provider: 'trellix', name: 'Trellix ESM', defaultSource: 'Trellix ESM',
    signatures: [['Last Time', 'LastTime'], ['Signature ID', 'sig_id'], ['Src IP', 'Source IP'], ['Data Source', 'DataSource']],
    overrides: {
      timestamp: ['Last Time', 'LastTime', 'Timestamp'],
      ruleId: ['Signature ID', 'sig_id', 'Rule ID'],
      ruleName: ['Alert Name', 'Event Name', 'Signature Name', 'sig_message', 'Rule Name'],
      source: ['Data Source', 'Log Source', 'Source'],
      severity: ['Severity', 'Alert Severity'],
      sourceIp: ['Src IP', 'Source IP', 'src'],
      destinationIp: ['Dst IP', 'Destination IP', 'dst'],
      sourcePort: ['Src Port', 'Source Port', 'spt'],
      destinationPort: ['Dst Port', 'Destination Port', 'dpt'],
    },
  },
  {
    provider: 'splunk', name: 'Splunk ES', defaultSource: 'Splunk ES',
    signatures: [['_time'], ['search_name', 'rule_name'], ['sourcetype'], ['severity', 'urgency']],
    overrides: {
      timestamp: ['_time', 'timestamp'],
      ruleId: ['rule_id', 'ruleId', 'detection_id'],
      ruleName: ['search_name', 'rule_name', 'ruleName'],
      originalId: ['event_id', 'alert_id', 'originalId'],
      source: ['sourcetype', 'sourceType'],
      severity: ['severity', 'eventSeverity'],
      sourceIp: ['src_ip', 'source.ip', 'sourceIp'],
      destinationIp: ['dest_ip', 'dst_ip', 'destination.ip', 'destinationIp'],
      username: ['user', 'username'],
      hostname: ['host', 'hostname'],
      message: ['_raw', 'message'],
    },
  },
  {
    provider: 'wazuh', name: 'Wazuh 4.x Alerts', defaultSource: 'Wazuh',
    signatures: [['rule.id'], ['rule.level'], ['agent.id', 'agent.name'], ['rule.description']],
    overrides: {
      timestamp: ['timestamp'],
      originalId: ['id', 'alertId'],
      ruleId: ['rule.id', 'ruleId'],
      ruleName: ['rule.description', 'ruleName'],
      severity: ['rule.level', 'severity'],
      source: ['logsource', 'log_source', 'eventSource'],
      sourceIp: ['data.srcip', 'data.src_ip', 'source.ip', 'sourceIp'],
      destinationIp: ['data.dstip', 'data.dst_ip', 'destination.ip', 'destinationIp'],
      hostname: ['agent.name', 'hostname'],
      message: ['full_log', 'message'],
      mitreTactic: ['rule.mitre.tactic'],
      mitreTechnique: ['rule.mitre.id'],
    },
  },
  {
    provider: 'sentinel', name: 'Microsoft Sentinel', defaultSource: 'Microsoft Sentinel',
    signatures: [['TimeGenerated'], ['AlertName'], ['AlertSeverity'], ['SystemAlertId', 'ProviderName', 'ProductName']],
    overrides: {
      timestamp: ['TimeGenerated', 'timestamp'],
      originalId: ['SystemAlertId', 'VendorOriginalId', 'alertId'],
      ruleId: ['AnalyticsRuleId', 'RuleId'],
      ruleName: ['AlertName', 'DisplayName', 'RuleName'],
      severity: ['AlertSeverity', 'Severity'],
      source: ['ProviderName', 'ProductName', 'SourceSystem'],
      vendor: ['VendorName', 'Vendor'],
      product: ['ProductName', 'Product'],
      message: ['Description', 'Message'],
      mitreTactic: ['Tactics'],
      mitreTechnique: ['Techniques'],
    },
  },
]

function headerKey(header: string, format: ParsedImportData['format']): string {
  const name = format === 'json' && header.startsWith('/')
    ? header.slice(1).split('/').map(part => part.replace(/~1/g, '/').replace(/~0/g, '~')).join('.')
    : header
  return normalizeFieldName(name)
}

function buildHeaderIndex(parsed: ParsedImportData): Map<string, string[]> {
  const index = new Map<string, string[]>()
  for (const header of new Set(parsed.headers)) {
    const key = headerKey(header, parsed.format)
    if (!key) continue
    const matches = index.get(key) ?? []
    matches.push(header)
    index.set(key, matches)
  }
  return index
}

// Prefer documented/profile-specific aliases in order. If a single alias
// matches multiple original fields, leave it unresolved for manual review.
function preferredHeader(index: Map<string, string[]>, aliases: readonly string[]): string | undefined {
  for (const alias of aliases) {
    const matches = index.get(normalizeFieldName(alias))
    if (matches?.length) return matches.length === 1 ? matches[0] : undefined
  }
  return undefined
}

// Profile-specific mappings take precedence over generic suggestions. If
// multiple fields have the same priority, leave them for manual review.
function resolveMappingConflicts(
  mapping: FieldMapping,
  explicitFields: ReadonlySet<MappableAlertField>,
): void {
  const owners = new Map<string, MappableAlertField[]>()
  for (const field of Object.keys(mapping) as MappableAlertField[]) {
    const header = mapping[field]
    if (!header) continue
    const fields = owners.get(header) ?? []
    fields.push(field)
    owners.set(header, fields)
  }
  for (const fields of owners.values()) {
    if (fields.length < 2) continue
    const explicit = fields.filter(field => explicitFields.has(field))
    const winner = explicit.length === 1 ? explicit[0] : undefined
    for (const field of fields) {
      if (field !== winner) delete mapping[field]
    }
  }
}

export function buildImportProfile(
  parsed: ParsedImportData,
  provider: SIEMProvider,
): ImportProfile {
  const index = buildHeaderIndex(parsed)
  const mapping = { ...suggestFieldMapping(parsed.headers, parsed.format).mapping }
  const definition = DEFINITIONS.find(item => item.provider === provider)

  // Urgency and priority are not equivalent to event severity.
  if (mapping.severity && ['urgency', 'priority'].includes(headerKey(mapping.severity, parsed.format))) {
    delete mapping.severity
  }

  const explicitFields = new Set<MappableAlertField>()
  if (definition) {
    for (const field of Object.keys(definition.overrides) as MappableAlertField[]) {
      const aliases = definition.overrides[field]
      if (!aliases) continue
      delete mapping[field]
      const header = preferredHeader(index, aliases)
      if (header) {
        mapping[field] = header
        explicitFields.add(field)
      }
    }
  }

  resolveMappingConflicts(mapping, explicitFields)

  return {
    id: provider === 'generic' ? `generic-${parsed.format}` : `${provider}-builtin`,
    name: definition?.name ?? `Generic ${parsed.format.toUpperCase()}`,
    provider,
    fieldMapping: mapping,
    timestampConfig: { ...DEFAULT_TIMESTAMP_CONFIG },
    defaultSource: definition?.defaultSource,
    isBuiltIn: true,
  }
}

// Confidence is a header-match score, not a probability or proof of origin.
// Generic is available separately and is not ranked as a vendor match.
export function detectImportProfiles(parsed: ParsedImportData): ProfileMatch[] {
  const index = buildHeaderIndex(parsed)
  const results: ProfileMatch[] = []
  for (const definition of DEFINITIONS) {
    const matchedFields: string[] = []
    const missingFields: string[] = []
    for (const aliases of definition.signatures) {
      const match = preferredHeader(index, aliases)
      if (match) matchedFields.push(match)
      else missingFields.push(aliases.join(' / '))
    }
    // Require both leading identifying groups plus at least one other.
    if (!preferredHeader(index, definition.signatures[0]!) ||
        !preferredHeader(index, definition.signatures[1]!) || matchedFields.length < 3) continue
    results.push({
      profile: buildImportProfile(parsed, definition.provider),
      confidence: Math.round(100 * matchedFields.length / definition.signatures.length),
      matchedFields,
      missingFields,
    })
  }
  return results.sort((a, b) => b.confidence - a.confidence || a.profile.name.localeCompare(b.profile.name))
}

export interface ProfileImportSelection {
  config: ImportConfig
  severityScale: SeverityScale
}

// Recompute after manual mapping changes. Only the Wazuh rule.level field
// triggers numeric Wazuh normalization; other fields remain textual.
export function resolveSeverityScale(config: ImportConfig, format: ParsedImportData['format']): SeverityScale {
  return config.provider === 'wazuh' && config.fieldMapping.severity &&
    headerKey(config.fieldMapping.severity, format) === 'rulelevel'
    ? 'wazuh-level' : 'text'
}

export function prepareProfileImport(
  parsed: ParsedImportData,
  provider: SIEMProvider,
  datasetName: string,
): ProfileImportSelection {
  const profile = buildImportProfile(parsed, provider)
  const config: ImportConfig = {
    datasetName: datasetName.trim() || parsed.fileName,
    provider: profile.provider,
    fieldMapping: { ...profile.fieldMapping },
    timestampConfig: { ...profile.timestampConfig },
    defaultSource: profile.defaultSource,
    defaultVendor: profile.defaultVendor,
    defaultProduct: profile.defaultProduct,
    preserveCustomFields: true,
  }
  return { config, severityScale: resolveSeverityScale(config, parsed.format) }
}
