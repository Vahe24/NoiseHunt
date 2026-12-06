
import type { Severity } from './alert'

export interface RuleAnalytics {
  key: string

  ruleId: string
  ruleName: string
  source: string

  severity: Severity
  severityDistribution: Record<Severity, number>

  // Alert volume
  totalAlerts: number
  percentage: number

  // Unique entities
  uniqueSourceIps: number
  uniqueDestinationIps: number
  uniqueUsernames: number
  uniqueHostnames: number

  // Analyst classification
  truePositives: number
  falsePositives: number
  benignPositives: number
  unclassifiedAlerts: number

  falsePositiveRate: number | null
  classificationCoverage: number

  // Time range
  firstSeen: string | null
  lastSeen: string | null
}
