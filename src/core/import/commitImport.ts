import type { Dataset } from '../../types/dataset'
import type { ValidatedImportResult } from '../../types/dataQuality'

interface DatasetTarget {
  datasets: readonly Dataset[]
  addDataset: (dataset: Dataset) => void
  setActiveDataset: (datasetId: string) => void
}

// Commit exactly the preview that was reviewed, without re-normalizing.
export function commitImportPreview(
  result: ValidatedImportResult,
  target: DatasetTarget,
): void {
  const dataset = result.dataset

  if (!result.success || !dataset || dataset.alerts.length === 0) {
    throw new Error('No valid alerts are available to import.')
  }

  const { metadata, alerts } = dataset
  if (metadata.isDemo || !metadata.id.trim() || ['demo', 'none'].includes(metadata.id)) {
    throw new Error('Invalid imported dataset identifier.')
  }

  if (
    alerts.length !== result.importedAlerts ||
    metadata.totalAlerts !== alerts.length ||
    metadata.rejectedRows !== result.rejectedRows ||
    result.importedAlerts + result.rejectedRows !== result.totalRows
  ) {
    throw new Error('Import counts are inconsistent. Refresh the preview.')
  }

  const existing = target.datasets.find(item => item.metadata.id === metadata.id)
  if (existing) {
    if (existing !== dataset) {
      throw new Error('Dataset identifier already exists. Refresh the preview.')
    }
    target.setActiveDataset(metadata.id)
    return
  }

  // addDataset preserves other datasets and selects the new one.
  target.addDataset(dataset)
}
