import { describe, expect, it } from 'vitest'
import type { ImportConfig, ParsedImportData, RawRecord } from '../../types/import'
import { MAPPING_SAMPLE_LIMIT, validateMappingContent } from './mappingContentValidation'

const config: ImportConfig = {
  datasetName: 'Synthetic test',
  provider: 'generic',
  fieldMapping: { timestamp: 'Time', ruleName: 'Rule', source: 'Source', sourceIp: 'IP', username: 'User', severity: 'Severity' },
  timestampConfig: { format: 'iso', missingTimezone: 'reject' },
  preserveCustomFields: true,
}

const row = {
  Time: '2026-12-06T10:00:00Z', Rule: 'Failed Login', Source: 'Demo SIEM',
  IP: '192.0.2.10', User: 'demo.admin', Severity: 'Medium',
  Verdict: 'true_positive', Port: '443',
}

function makeParsed(records: RawRecord[]): ParsedImportData {
  return {
    format: 'csv', fileName: 'synthetic.csv', fileSize: 100,
    headers: Object.keys(row), rows: records.map((data, index) => ({ rowNumber: index + 2, data })),
    totalRows: records.length, rejectedRows: 0, issues: [], totalIssues: 0,
  }
}

const parsed = makeParsed([row, row])

describe('Mapping content validation', () => {
  it('accepts correct mappings without requiring classification', () => {
    const result = validateMappingContent(parsed, config)
    expect(result.isValid).toBe(true)
    expect(result.checkedRows).toBe(2)
    expect(result.errors).toEqual([])
  })

  it('rejects Src IP reused for classification', () => {
    const result = validateMappingContent(parsed, {
      ...config, fieldMapping: { ...config.fieldMapping, classification: 'IP' },
    })
    expect(result.isValid).toBe(false)
    expect(result.conflictingFields).toContain('sourceIp')
    expect(result.conflictingFields).toContain('classification')
  })

  it('rejects username assigned to classification without a duplicate mapping', () => {
    const result = validateMappingContent(parsed, {
      ...config, fieldMapping: { ...config.fieldMapping, username: undefined, classification: 'User' },
    })
    expect(result.conflictingFields).toEqual([])
    expect(result.isValid).toBe(false)
    expect(result.fields.find(field => field.field === 'classification')?.invalid).toBe(2)
  })

  it('rejects a username column assigned to timestamp', () => {
    const result = validateMappingContent(parsed, {
      ...config, fieldMapping: { ...config.fieldMapping, username: undefined, timestamp: 'User' },
    })
    expect(result.isValid).toBe(false)
    expect(result.fields.find(field => field.field === 'timestamp')?.status).toBe('error')
  })

  it('rejects a rule name column assigned to destination port', () => {
    const result = validateMappingContent(parsed, {
      ...config, fieldMapping: { ...config.fieldMapping, destinationPort: 'Rule' },
    })
    expect(result.fields.find(field => field.field === 'destinationPort')?.status).toBe('error')
    expect(result.isValid).toBe(false)
  })

  it('accepts a genuine classification and port', () => {
    const result = validateMappingContent(parsed, {
      ...config, fieldMapping: { ...config.fieldMapping, classification: 'Verdict', destinationPort: 'Port' },
    })
    expect(result.isValid).toBe(true)
    expect(result.fields.find(field => field.field === 'classification')?.status).toBe('valid')
  })

  it('warns about partially invalid timestamps', () => {
    const result = validateMappingContent(makeParsed([row, { ...row, Time: 'bad' }]), config)
    expect(result.isValid).toBe(true)
    expect(result.fields.find(field => field.field === 'timestamp')).toMatchObject({ status: 'warning', invalid: 1 })
  })

  it('warns rather than guessing unrecognized numeric severity', () => {
    const result = validateMappingContent(makeParsed([{ ...row, Severity: '80' }]), config)
    expect(result.isValid).toBe(true)
    expect(result.fields.find(field => field.field === 'severity')?.status).toBe('warning')
  })

  it('rejects empty required values and accepts an explicit source fallback', () => {
    const noSource = makeParsed([{ ...row, Source: '' }])
    expect(validateMappingContent(noSource, config).isValid).toBe(false)
    expect(validateMappingContent(noSource, { ...config, defaultSource: 'Demo SIEM' }).isValid).toBe(true)
  })

  it('bounds the number of checked records', () => {
    const result = validateMappingContent(makeParsed(Array.from({ length: MAPPING_SAMPLE_LIMIT + 20 }, () => row)), config)
    expect(result.checkedRows).toBe(MAPPING_SAMPLE_LIMIT)
    expect(result.totalRows).toBe(MAPPING_SAMPLE_LIMIT + 20)
  })
})
