import { describe, expect, it } from 'vitest'
import type { ImportConfig } from '../../types/import'
import { prepareProfileImport } from '../profiles/importProfiles'
import { prepareImport, executeImport } from './importPipeline'
import { calculateDataQuality } from '../validation/dataQuality'

const csvHeader = 'Timestamp,Rule,Severity,IP,Port\n'
const validRow = '2026-12-06T10:00:00Z,Failed Login,High,192.0.2.10,443'

function csvFile(body: string): File {
  return new File([csvHeader + body], 'alerts.csv')
}

const config: ImportConfig = {
  datasetName: 'Test Dataset',
  provider: 'generic',
  fieldMapping: {
    timestamp: 'Timestamp', ruleName: 'Rule', severity: 'Severity',
    sourceIp: 'IP', destinationPort: 'Port',
  },
  timestampConfig: { format: 'auto', missingTimezone: 'reject' },
  defaultSource: 'Test SIEM',
  preserveCustomFields: true,
}

const id = { datasetId: 'test-dataset' }
const csvOptions = { csv: { delimiter: ',' as const } }

async function prepareCsv(body = validRow) {
  return prepareImport(csvFile(body), csvOptions)
}

describe('Import Pipeline', () => {
  it('prepares CSV without creating a dataset', async () => {
    const prepared = await prepareCsv()
    expect(prepared.parsed.rows).toHaveLength(1)
    expect(prepared.genericProfile.provider).toBe('generic')
    expect(prepared).not.toHaveProperty('dataset')
  })

  it('creates a normalized dataset with correct metadata', async () => {
    const prepared = await prepareCsv()
    const result = executeImport(prepared, config, id)
    expect(result.success).toBe(true)
    expect(result.dataset?.metadata).toMatchObject({
      id: 'test-dataset', name: 'Test Dataset', format: 'csv', provider: 'generic',
      totalAlerts: 1, rejectedRows: 0, isDemo: false,
      startTime: '2026-12-06T10:00:00.000Z', endTime: '2026-12-06T10:00:00.000Z',
    })
    expect(result.dataset?.alerts[0]?.severity).toBe('High')
    expect(result.quality.score).toBe(100)
    expect(result.quality.classificationCoverage).toBe(0)
  })

  it('counts parser and normalization rejections together', async () => {
    const prepared = await prepareCsv(validRow + '\ninvalid,Failed Login,High,192.0.2.10,443\nBroken Row')
    const result = executeImport(prepared, config, id)
    expect(result.totalRows).toBe(3)
    expect(result.importedAlerts).toBe(1)
    expect(result.rejectedRows).toBe(2)
    expect(result.totalIssues).toBe(2)
    expect(result.quality.acceptanceRate).toBe(33.33)
  })

  it('does not penalize unselected optional fields', async () => {
    const prepared = await prepareCsv()
    const result = executeImport(prepared, config, { ...id, expectedFields: ['sourceIp', 'destinationPort'] })
    expect(result.quality.selectedFieldCoverage).toBe(100)
    expect(result.quality.score).toBe(100)
    expect(result.quality.fields.find(field => field.field === 'username')?.missing).toBe(1)
  })

  it('includes explicitly expected but missing fields in the score', async () => {
    const prepared = await prepareCsv()
    const result = executeImport(prepared, config, { ...id, expectedFields: ['sourceIp', 'username'] })
    expect(result.quality.selectedFieldCoverage).toBe(50)
    expect(result.quality.score).toBe(92.5)
  })

  it('returns diagnostics but no dataset if all records are rejected', async () => {
    const prepared = await prepareCsv('invalid,Failed Login,High,192.0.2.10,443')
    const result = executeImport(prepared, config, id)
    expect(result.success).toBe(false)
    expect(result.dataset).toBeNull()
    expect(result.quality.score).toBe(0)
    expect(result.quality.knownSeverityRate).toBeNull()
    expect(result.issues[0]?.code).toBe('INVALID_TIMESTAMP')
  })

  it('does not interpret numeric Wazuh severity without explicit scale', async () => {
    const prepared = await prepareImport(new File([JSON.stringify([{ timestamp: '2026-12-06T10:00:00Z', rule: { id: '5710', level: 12, description: 'Failed SSH' }, agent: { name: 'DEMO' } }])], 'alerts.json'))
    expect(prepared.suggestedProfiles[0]?.profile.provider).toBe('wazuh')
    const selection = prepareProfileImport(prepared.parsed, 'wazuh', 'Wazuh dataset')
    expect(executeImport(prepared, selection.config, id).dataset?.alerts[0]?.severity).toBe('Unknown')
    const result = executeImport(prepared, selection.config, { ...id, severityScale: selection.severityScale })
    expect(result.dataset?.alerts[0]?.severity).toBe('High')
  })

  it('rejects inconsistent record counts', () => {
    expect(() => calculateDataQuality({ alerts: [], totalRows: 1, acceptedRows: 0, rejectedRows: 0, issues: [], totalIssues: 0 })).toThrow('inconsistent')
  })

  it('counts omitted diagnostics separately', () => {
    const quality = calculateDataQuality({ alerts: [], totalRows: 5, acceptedRows: 0, rejectedRows: 5, issues: [], totalIssues: 5 })
    expect(quality.omittedIssueCount).toBe(5)
  })

  it('rejects invalid required mapping', async () => {
    const prepared = await prepareCsv()
    expect(() => executeImport(prepared, { ...config, fieldMapping: {} }, id)).toThrow('Timestamp mapping is required')
  })

  it('reports preparation and execution stages', async () => {
    const stages: string[] = []
    const onProgress = (progress: { stage: string }) => stages.push(progress.stage)
    const prepared = await prepareImport(csvFile(validRow), { ...csvOptions, onProgress })
    executeImport(prepared, config, { ...id, onProgress })
    expect(stages).toEqual(['reading', 'parsing', 'detecting-profile', 'mapping', 'normalizing', 'validating', 'completed'])
  })

  it('reports invalid file errors without creating a dataset', async () => {
    await expect(prepareImport(new File(['x'], 'alerts.exe'))).rejects.toThrow('Unsupported file format')
  })
})
