
import type { Severity } from './alert'

export type VolumeInterval =
  | 'hour'
  | 'day'
  | 'week'

export interface SeverityDistribution {
  name: Severity
  value: number
  percentage: number
  color: string
}

export interface AlertVolumePoint {
  date: string
  timestamp: string
  alerts: number
}

export interface AlertStatistics {
  totalAlerts: number
  activeRules: number
  activeSources: number

  criticalAlerts: number
  highAlerts: number

  averageAlertsPerHour: number
  averageAlertsPerDay: number

  peakVolume: number
  peakTimestamp: string | null

  startTime: string | null
  endTime: string | null
}
