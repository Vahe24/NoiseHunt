import { describe, it, expect } from 'vitest'
import type { ParsedImportData } from '../../types/import'
import { buildImportProfile, detectImportProfiles, prepareProfileImport, resolveSeverityScale } from './importProfiles'
import { normalizeProfileSeverity } from './severityProfiles'
import { normalizeAlerts } from '../normalization/normalizeAlerts'
import { parseJsonFile } from '../parsers/jsonParser'

function sample(headers: string[], format: 'csv' | 'json' = 'csv'): ParsedImportData {
  return {format, fileName: `sample.${format}`, fileSize: 100, headers, rows: [], totalRows: 0, rejectedRows: 0, issues: [], totalIssues: 0}
}

describe('SIEM import profiles', () => {
  it('suggests Trellix for matching export headers', () => {
    const parsed = sample(['Last Time', 'Signature ID', 'Alert Name', 'Severity', 'Src IP', 'Data Source'])
    const match = detectImportProfiles(parsed)[0]
    expect(match?.profile.provider).toBe('trellix')
    expect(match?.profile.fieldMapping.ruleName).toBe('Alert Name')
    expect(match?.confidence).toBe(100)
  })
  it('prefers Splunk severity over urgency and sourcetype over source', () => {
    const parsed = sample(['_time', 'search_name', 'severity', 'urgency', 'sourcetype', 'source'])
    const profile = buildImportProfile(parsed, 'splunk')
    expect(profile.fieldMapping.severity).toBe('severity')
    expect(profile.fieldMapping.source).toBe('sourcetype')
    expect(detectImportProfiles(parsed)[0]?.profile.provider).toBe('splunk')
  })
  it('does not automatically map urgency or priority to severity', () => {
    for (const provider of ['splunk', 'generic'] as const) {
      const profile = buildImportProfile(sample(['_time', 'search_name', 'urgency']), provider)
      expect(profile.fieldMapping.severity).toBeUndefined()
    }
    expect(buildImportProfile(sample(['priority']), 'generic').fieldMapping.severity).toBeUndefined()
  })
  it('recognizes the Sentinel SecurityAlert schema', () => {
    const parsed = sample(['TimeGenerated', 'SystemAlertId', 'AlertName', 'AlertSeverity', 'ProviderName'])
    const profile = detectImportProfiles(parsed)[0]?.profile
    expect(profile?.provider).toBe('sentinel')
    expect(profile?.fieldMapping.originalId).toBe('SystemAlertId')
    expect(profile?.fieldMapping.ruleId).toBeUndefined()
    expect(profile?.fieldMapping.severity).toBe('AlertSeverity')
  })
  it('does not identify a vendor from common headers alone', () => {
    expect(detectImportProfiles(sample(['Timestamp', 'Severity', 'Source IP']))).toEqual([])
  })
  it('leaves ambiguous equivalent fields unresolved', () => {
    const profile = buildImportProfile(sample(['Src IP', 'src_ip']), 'trellix')
    expect(profile.fieldMapping.sourceIp).toBeUndefined()
  })
  it('keeps numeric severity unknown without a selected scale', () => {
    expect(normalizeProfileSeverity(12)).toBe('Unknown')
    expect(normalizeProfileSeverity(90)).toBe('Unknown')
  })
  it('maps Wazuh boundaries and retains invalid levels as Unknown', () => {
    const expected = ['Unknown','Info','Info','Info','Low','Low','Low','Medium','Medium','Medium','High','High','High','High','Critical','Critical','Critical']
    expected.forEach((severity, level) => expect(normalizeProfileSeverity(level, 'wazuh-level')).toBe(severity))
    for (const value of [-1, 17, 12.5, 'invalid']) expect(normalizeProfileSeverity(value, 'wazuh-level')).toBe('Unknown')
  })
  it('resolves the scale again after changing the mapped field', () => {
    const parsed = sample(['/timestamp', '/rule/id', '/rule/level', '/severity'], 'json')
    const selection = prepareProfileImport(parsed, 'wazuh', 'Test')
    expect(selection.severityScale).toBe('wazuh-level')
    selection.config.fieldMapping.severity = '/severity'
    expect(resolveSeverityScale(selection.config, 'json')).toBe('text')
  })
  it('normalizes a Wazuh record while preserving its original severity', async () => {
    const original = {timestamp: '2026-12-06T10:00:00Z', rule: {id: '5710', level: 12, description: 'Failed SSH'}, agent: {name: 'DEMO-01'}, data: {srcip: '192.0.2.10'}}
    const parsed = await parseJsonFile(new File([JSON.stringify([original])], 'wazuh.json'))
    expect(detectImportProfiles(parsed)[0]?.profile.provider).toBe('wazuh')
    const { config, severityScale } = prepareProfileImport(parsed, 'wazuh', 'Wazuh Test')
    const result = normalizeAlerts(parsed, config, 'test-wazuh', severityScale)
    expect(result.acceptedRows).toBe(1)
    expect(result.alerts[0]).toMatchObject({severity: 'High', originalSeverity: '12', source: 'Wazuh', raw: original})
    expect(result.issues).toEqual([])
    expect(normalizeAlerts(parsed, config, 'legacy-test').alerts[0]?.severity).toBe('Unknown')
  })
})


describe('Profile mapping conflict regression', () => {
  it('maps Splunk event_id only to originalId in urgency-only exports', () => {
    const parsed = sample(['_time', 'search_name', 'rule_id', 'urgency', 'sourcetype', 'src_ip', 'dest_ip', 'user', 'event_id'])
    const profile = buildImportProfile(parsed, 'splunk')
    expect(profile.fieldMapping.originalId).toBe('event_id')
    expect(profile.fieldMapping.eventId).toBeUndefined()
    expect(profile.fieldMapping.severity).toBeUndefined()
    expect(detectImportProfiles(parsed)[0]?.profile.fieldMapping).toEqual(profile.fieldMapping)
  })
  it('keeps distinct Splunk severity and original alert ID mappings', () => {
    const profile = buildImportProfile(sample(['_time', 'search_name', 'sourcetype', 'severity', 'event_id']), 'splunk')
    expect(profile.fieldMapping.originalId).toBe('event_id')
    expect(profile.fieldMapping.eventId).toBeUndefined()
    expect(profile.fieldMapping.severity).toBe('severity')
  })
  it('leaves competing explicit Sentinel mappings for manual review', () => {
    const profile = buildImportProfile(sample(['TimeGenerated', 'AlertName', 'AlertSeverity', 'ProductName']), 'sentinel')
    expect(profile.fieldMapping.source).toBeUndefined()
    expect(profile.fieldMapping.product).toBeUndefined()
  })
  it('preserves distinct Sentinel source and product fields', () => {
    const profile = buildImportProfile(sample(['TimeGenerated', 'AlertName', 'AlertSeverity', 'ProviderName', 'ProductName']), 'sentinel')
    expect(profile.fieldMapping.source).toBe('ProviderName')
    expect(profile.fieldMapping.product).toBe('ProductName')
  })
})
