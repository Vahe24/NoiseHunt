
import { useMemo, useState } from 'react'

import { useDatasetStore } from '../store/datasetStore'

import {
  calculateDashboardAnalytics,
} from '../core/analytics/dashboardAnalytics'

import type {
  AlertFilters,
} from '../types/filters'

import type {
  NormalizedAlert,
} from '../types/alert'

import type {
  VolumeInterval,
} from '../types/analytics'

const EMPTY_ALERTS: NormalizedAlert[] = []

export function useDashboardAnalytics(
  filters: AlertFilters,
  volumeInterval: VolumeInterval = 'day',
) {
  const datasets = useDatasetStore(
    (state) => state.datasets,
  )

  const activeDatasetId = useDatasetStore(
    (state) => state.activeDatasetId,
  )

  const isLoading = useDatasetStore(
    (state) => state.isLoading,
  )

  const error = useDatasetStore(
    (state) => state.error,
  )

  const [fallbackReferenceTime] = useState(
    () => Date.now(),
  )

  const activeDataset = useMemo(
    () =>
      datasets.find(
        (dataset) =>
          dataset.metadata.id === activeDatasetId,
      ) ?? null,

    [datasets, activeDatasetId],
  )

  const alerts =
    activeDataset?.alerts ?? EMPTY_ALERTS

  const referenceTime = useMemo(() => {
    const endTime =
      activeDataset?.metadata.endTime

    if (endTime) {
      const timestamp = Date.parse(endTime)

      if (Number.isFinite(timestamp)) {
        return timestamp
      }
    }

    return fallbackReferenceTime
  }, [activeDataset, fallbackReferenceTime])

  const result = useMemo(() => {
    try {
      return {
        analytics: calculateDashboardAnalytics(
          alerts,
          {
            filters,
            referenceTime,
            volumeInterval,
          },
        ),

        analyticsError: null,
      }
    } catch (error) {
      return {
        analytics: null,

        analyticsError:
          error instanceof Error
            ? error.message
            : 'Analytics calculation failed.',
      }
    }
  }, [
    alerts,
    filters,
    referenceTime,
    volumeInterval,
  ])

  return {
    activeDataset,

    hasDataset: activeDataset !== null,

    isLoading,

    error: error ?? result.analyticsError,

    analytics: result.analytics,
  }
}
