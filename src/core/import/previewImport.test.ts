import { describe, expect, it } from 'vitest'
import type { ImportConfig } from '../../types/import'
import { prepareImport } from './importPipeline'
import { createImportPreview, splitMappingWarnings } from './previewImport'

const config: ImportConfig = {
  datasetName: 'Preview test', provider: 'generic',
  fieldMapping: { timestamp: 'Time', ruleName: 'Rule', severity: 'Severity', sourceIp: 'IP', username: 'User' },
  timestampConfig: { format: 'auto', missingTimezone: 'reject' },
  defaultSource: 'Test SIEM', preserveCustomFields: true,
}
const header = 'Time,Rule,Severity,IP,User\n'
const valid = '2026-12-06T10:00:00Z,Failed Login,Medium,192.0.2.10,demo.admin'
const options = { datasetId: 'preview-test' }

async function prepared(body = valid) {
  return prepareImport(new File([header + body], 'preview.csv'), { csv: { delimiter: ',' } })
}

describe('Import Preview', () => {
  it('creates a preview with raw and normalized records and quality metrics', async () => {
    const input = await prepared()
    const result = createImportPreview(input, config, options)
    expect(result.success).toBe(true)
    expect(result.importedAlerts).toBe(1)
    expect(result.quality.score).toBe(100)
    expect(result.quality.classificationCoverage).toBe(0)
    expect(result.dataset?.alerts[0]).toMatchObject({
      ruleName: 'Failed Login', severity: 'Medium', sourceIp: '192.0.2.10',
      classification: 'unknown', raw: { Rule: 'Failed Login', Severity: 'Medium' },
    })
    expect(input).not.toHaveProperty('dataset')
  })

  it('blocks classification mapped to username even without a duplicate assignment', async () => {
    const input = await prepared()
    const { username: _username, ...mapping } = config.fieldMapping
    // Remove the original mapping so content validation alone catches this error.
    expect(_username).toBe('User')
    expect(() => createImportPreview(input, {
      ...config, fieldMapping: { ...mapping, classification: 'User' },
    }, options)).toThrow(/invalid for classification/)
  })

  it('blocks conflicting mapping assignments', async () => {
    const input = await prepared()
    expect(() => createImportPreview(input, {
      ...config, fieldMapping: { ...config.fieldMapping, classification: 'IP' },
    }, options)).toThrow(/assigned to multiple fields/)
  })

  it('reports partially rejected data in the preview', async () => {
    const input = await prepared(valid + '\ninvalid,Failed Login,Medium,192.0.2.10,demo.admin')
    const result = createImportPreview(input, config, options)
    expect(result.totalRows).toBe(2)
    expect(result.importedAlerts).toBe(1)
    expect(result.rejectedRows).toBe(1)
    expect(result.issues[0]?.code).toBe('INVALID_TIMESTAMP')
    expect(result.quality.acceptanceRate).toBe(50)
  })

  it('does not modify parsed records during preview', async () => {
    const input = await prepared()
    const before = JSON.stringify(input.parsed)
    createImportPreview(input, config, options)
    expect(JSON.stringify(input.parsed)).toBe(before)
  })

  it('treats missing classification as information but keeps actionable warnings', () => {
    const result = splitMappingWarnings([
      'Classification is not mapped. TP/FP analytics will be unavailable.',
      'Severity is not mapped. Alerts will use Unknown severity.',
      'Source field "IP" is assigned to multiple fields: sourceIp, classification.',
    ])
    expect(result.information).toHaveLength(1)
    expect(result.actionable).toEqual(['Severity is not mapped. Alerts will use Unknown severity.'])
  })
})
