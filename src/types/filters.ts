
import type {
  Severity,
  AlertClassification,
} from './alert'

export type TimeRange =
  | '24h'
  | '7d'
  | '30d'
  | 'all'
  | 'custom'

export interface AlertFilters {
  // Time filters
  timeRange?: TimeRange
  startTime?: string
  endTime?: string

  // Detection filters
  severities?: Severity[]
  ruleIds?: string[]
  ruleNames?: string[]

  // Data source filters
  sources?: string[]
  vendors?: string[]
  products?: string[]

  // Network filters
  sourceIps?: string[]
  destinationIps?: string[]
  sourcePorts?: number[]
  destinationPorts?: number[]
  protocols?: string[]

  // Identity and endpoint filters
  usernames?: string[]
  hostnames?: string[]

  // Event filters
  categories?: string[]
  actions?: string[]

  // Classification filters
  classifications?: AlertClassification[]

  // Global search
  search?: string
}

export const defaultAlertFilters: AlertFilters = {
  timeRange: '7d',
  severities: [],
  search: '',
}
