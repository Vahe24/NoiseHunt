
import type { NormalizedAlert } from './alert'

export type DatasetFormat =
  | 'csv'
  | 'json'
  | 'manual'
  | 'demo'

export type SIEMProvider =
  | 'trellix'
  | 'splunk'
  | 'wazuh'
  | 'sentinel'
  | 'generic'

export interface DatasetMetadata {
  id: string
  name: string
  description?: string

  // Dataset origin
  format: DatasetFormat
  provider: SIEMProvider
  fileName?: string
  fileSize?: number

  // Dataset timestamps
  createdAt: string
  updatedAt: string

  // Alert time range
  startTime: string | null
  endTime: string | null

  // Import statistics
  totalAlerts: number
  rejectedRows: number

  // Dataset properties
  isDemo: boolean
  tags?: string[]
}

export interface Dataset {
  metadata: DatasetMetadata
  alerts: NormalizedAlert[]
}
