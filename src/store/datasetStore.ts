
import { create } from 'zustand'

import type { Dataset } from '../types/dataset'
import { generateDemoDataset } from '../core/demo/generateDemoDataset'

interface DatasetState {
  datasets: Dataset[]
  activeDatasetId: string | null

  isLoading: boolean
  error: string | null

  addDataset: (dataset: Dataset) => void

  removeDataset: (datasetId: string) => void

  setActiveDataset: (datasetId: string | null) => void

  getActiveDataset: () => Dataset | null

  loadDemoDataset: (count?: number) => void

  clearDatasets: () => void

  clearError: () => void
}

export const useDatasetStore = create<DatasetState>(
  (set, get) => ({

    // Initial state

    datasets: [],

    activeDatasetId: null,

    isLoading: false,

    error: null,

    // Add or replace a dataset

    addDataset: (dataset) => {
      set((state) => ({
        datasets: [
          ...state.datasets.filter(
            (item) =>
              item.metadata.id !== dataset.metadata.id,
          ),
          dataset,
        ],

        activeDatasetId: dataset.metadata.id,

        error: null,
      }))
    },

    // Remove a dataset

    removeDataset: (datasetId) => {
      set((state) => {
        const remainingDatasets =
          state.datasets.filter(
            (dataset) =>
              dataset.metadata.id !== datasetId,
          )

        const activeDatasetId =
          state.activeDatasetId === datasetId
            ? remainingDatasets[0]?.metadata.id ?? null
            : state.activeDatasetId

        return {
          datasets: remainingDatasets,
          activeDatasetId,
        }
      })
    },

    // Select an active dataset

    setActiveDataset: (datasetId) => {
      if (datasetId === null) {
        set({
          activeDatasetId: null,
          error: null,
        })

        return
      }

      const exists = get().datasets.some(
        (dataset) =>
          dataset.metadata.id === datasetId,
      )

      if (!exists) {
        set({
          error: 'Dataset not found.',
        })

        return
      }

      set({
        activeDatasetId: datasetId,
        error: null,
      })
    },

    // Return the currently selected dataset

    getActiveDataset: () => {
      const {
        datasets,
        activeDatasetId,
      } = get()

      return (
        datasets.find(
          (dataset) =>
            dataset.metadata.id === activeDatasetId,
        ) ?? null
      )
    },

    // Generate and load synthetic alerts

    loadDemoDataset: (count = 24850) => {
      if (get().isLoading) {
        return
      }

      set({
        isLoading: true,
        error: null,
      })

      try {
        const dataset =
          generateDemoDataset(count)

        set((state) => ({
          datasets: [
            ...state.datasets.filter(
              (item) => !item.metadata.isDemo,
            ),
            dataset,
          ],

          activeDatasetId: dataset.metadata.id,

          isLoading: false,

          error: null,
        }))
      } catch (error) {
        set({
          isLoading: false,

          error:
            error instanceof Error
              ? error.message
              : 'Failed to generate demo dataset.',
        })
      }
    },

    // Remove all datasets from memory

    clearDatasets: () => {
      set({
        datasets: [],
        activeDatasetId: null,
        isLoading: false,
        error: null,
      })
    },

    // Clear the current error

    clearError: () => {
      set({
        error: null,
      })
    },
  }),
)
