
export type StormDetectionMode =
  | 'static'
  | 'dynamic'
  | 'hybrid'

export type StormDetectionMethod =
  | 'static'
  | 'dynamic'

export interface StormDetectionConfig {
  mode: StormDetectionMode

  windowMinutes: number

  staticThreshold: number

  baselineWindows: number

  dynamicMultiplier: number

  minimumDynamicThreshold: number
}

export interface StormRuleContribution {
  ruleId: string
  ruleName: string
  source: string

  totalAlerts: number
  percentage: number
}

export interface StormVolumePoint {
  timestamp: string

  alerts: number

  baseline: number | null

  staticThreshold: number

  dynamicThreshold: number | null

  isStorm: boolean

  detectionMethods: StormDetectionMethod[]
}

export interface AlertStorm {
  id: string

  startTime: string
  endTime: string

  durationMinutes: number

  totalAlerts: number

  peakAlerts: number
  peakTimestamp: string

  affectedRules: number
  affectedSources: number

  criticalAlerts: number
  highAlerts: number

  detectionMethods: StormDetectionMethod[]

  topRules: StormRuleContribution[]

  alertIds: string[]
}

export interface StormDetectionResult {
  totalAlerts: number

  totalStorms: number

  stormAlerts: number

  stormAlertPercentage: number

  skippedAlerts: number

  storms: AlertStorm[]

  timeline: StormVolumePoint[]
}

export const defaultStormConfig:
  StormDetectionConfig = {
    mode: 'hybrid',

    windowMinutes: 5,

    staticThreshold: 100,

    baselineWindows: 12,

    dynamicMultiplier: 3,

    minimumDynamicThreshold: 30,
  }
