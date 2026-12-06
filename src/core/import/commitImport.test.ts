import { describe, expect, it, vi } from 'vitest'
import type { Dataset } from '../../types/dataset'
import type { ValidatedImportResult } from '../../types/dataQuality'
import { commitImportPreview } from './commitImport'

function fixture() {
  const dataset: Dataset = {
    metadata: {
      id: 'import-1', name: 'test.csv', format: 'csv', provider: 'generic',
      createdAt: '2026-12-06T10:00:00Z', updatedAt: '2026-12-06T10:00:00Z',
      startTime: '2026-12-06T10:00:00Z', endTime: '2026-12-06T10:00:00Z',
      totalAlerts: 1, rejectedRows: 0, isDemo: false,
    },
    alerts: [{
      id: 'import-1:1', datasetId: 'import-1', timestamp: '2026-12-06T10:00:00Z',
      ruleId: 'R1', ruleName: 'Test Rule', severity: 'Medium', source: 'Test SIEM',
      classification: 'unknown', raw: {},
    }],
  }
  const result: ValidatedImportResult = {
    success: true, dataset, totalRows: 1, importedAlerts: 1, rejectedRows: 0,
    issues: [], totalIssues: 0, durationMs: 0,
    quality: {
      totalRows: 1, acceptedRows: 1, rejectedRows: 0, acceptanceRate: 100,
      knownSeverityRate: 100, classificationCoverage: 0, selectedFieldCoverage: null,
      score: 100, fields: [], selectedFields: [], totalIssues: 0, storedIssueCount: 0,
      omittedIssueCount: 0, duplicateAlertIds: 0,
    },
  }
  const target = { datasets: [] as Dataset[], addDataset: vi.fn(), setActiveDataset: vi.fn() }
  return { dataset, result, target }
}

describe('Import commit', () => {
  it('commits the exact reviewed dataset', () => {
    const { dataset, result, target } = fixture()
    commitImportPreview(result, target)
    expect(target.addDataset).toHaveBeenCalledTimes(1)
    expect(target.addDataset).toHaveBeenCalledWith(dataset)
  })

  it('preserves other datasets by adding only the imported one', () => {
    const { dataset, result, target } = fixture()
    const demo = { ...dataset, metadata: { ...dataset.metadata, id: 'demo-1', isDemo: true } }
    target.datasets.push(demo)
    commitImportPreview(result, target)
    expect(target.addDataset).toHaveBeenCalledTimes(1)
    expect(target.addDataset).toHaveBeenCalledWith(dataset)
    expect(target.datasets).toEqual([demo])
  })

  it('reactivates an already imported preview without adding a copy', () => {
    const { dataset, result, target } = fixture()
    target.datasets.push(dataset)
    commitImportPreview(result, target)
    expect(target.addDataset).not.toHaveBeenCalled()
    expect(target.setActiveDataset).toHaveBeenCalledWith(dataset.metadata.id)
  })

  it('rejects an identifier collision with a different dataset', () => {
    const { dataset, result, target } = fixture()
    target.datasets.push({ ...dataset })
    expect(() => commitImportPreview(result, target)).toThrow('already exists')
    expect(target.addDataset).not.toHaveBeenCalled()
  })

  it('rejects unsuccessful previews', () => {
    const { result, target } = fixture()
    expect(() => commitImportPreview({ ...result, success: false, dataset: null }, target)).toThrow('No valid alerts')
    expect(target.addDataset).not.toHaveBeenCalled()
  })

  it('rejects inconsistent record counts', () => {
    const { result, target } = fixture()
    expect(() => commitImportPreview({ ...result, importedAlerts: 2 }, target)).toThrow('inconsistent')
    expect(target.addDataset).not.toHaveBeenCalled()
  })
})
