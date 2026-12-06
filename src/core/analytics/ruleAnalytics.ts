
import type {
  NormalizedAlert,
  Severity,
} from '../../types/alert'

import type {
  RuleAnalytics,
} from '../../types/ruleAnalytics'

import {
  SEVERITY_ORDER,
} from './severityAnalytics'

interface RuleAccumulator {
  key: string

  ruleId: string
  ruleName: string
  source: string

  severityCounts: Record<Severity, number>

  totalAlerts: number

  sourceIps: Set<string>
  destinationIps: Set<string>
  usernames: Set<string>
  hostnames: Set<string>

  truePositives: number
  falsePositives: number
  benignPositives: number
  unclassifiedAlerts: number

  firstSeen: number
  lastSeen: number
}

function createAccumulator(
  alert: NormalizedAlert,
  key: string,
): RuleAccumulator {
  return {
    key,

    ruleId: alert.ruleId,
    ruleName: alert.ruleName,
    source: alert.source,

    severityCounts: {
      Critical: 0,
      High: 0,
      Medium: 0,
      Low: 0,
      Info: 0,
      Unknown: 0,
    },

    totalAlerts: 0,

    sourceIps: new Set<string>(),
    destinationIps: new Set<string>(),
    usernames: new Set<string>(),
    hostnames: new Set<string>(),

    truePositives: 0,
    falsePositives: 0,
    benignPositives: 0,
    unclassifiedAlerts: 0,

    firstSeen: Infinity,
    lastSeen: -Infinity,
  }
}

function addUniqueValue(
  values: Set<string>,
  value?: string,
): void {
  const normalized = value?.trim()

  if (normalized) {
    values.add(normalized)
  }
}

function getHighestSeverity(
  counts: Record<Severity, number>,
): Severity {
  for (const severity of SEVERITY_ORDER) {
    if (counts[severity] > 0) {
      return severity
    }
  }

  return 'Unknown'
}

function roundPercentage(
  value: number,
  total: number,
): number {
  if (total === 0) {
    return 0
  }

  return Number(
    ((value / total) * 100).toFixed(2),
  )
}

export function calculateRuleAnalytics(
  alerts: readonly NormalizedAlert[],
): RuleAnalytics[] {
  const rules = new Map<
    string,
    RuleAccumulator
  >()

  for (const alert of alerts) {
    const key = JSON.stringify([
      alert.source,
      alert.ruleId,
    ])

    let rule = rules.get(key)

    if (!rule) {
      rule = createAccumulator(alert, key)
      rules.set(key, rule)
    }

    // Count alerts

    rule.totalAlerts++

    rule.severityCounts[alert.severity]++

    // Unique network entities

    addUniqueValue(
      rule.sourceIps,
      alert.sourceIp,
    )

    addUniqueValue(
      rule.destinationIps,
      alert.destinationIp,
    )

    // Unique identities and endpoints

    addUniqueValue(
      rule.usernames,
      alert.username,
    )

    addUniqueValue(
      rule.hostnames,
      alert.hostname,
    )

    // Analyst classification

    switch (alert.classification) {
      case 'true_positive':
        rule.truePositives++
        break

      case 'false_positive':
        rule.falsePositives++
        break

      case 'benign_positive':
        rule.benignPositives++
        break

      default:
        rule.unclassifiedAlerts++
    }

    // First Seen / Last Seen

    const timestamp = Date.parse(
      alert.timestamp,
    )

    if (Number.isFinite(timestamp)) {
      rule.firstSeen = Math.min(
        rule.firstSeen,
        timestamp,
      )

      rule.lastSeen = Math.max(
        rule.lastSeen,
        timestamp,
      )
    }
  }

  const results: RuleAnalytics[] = []

  for (const rule of rules.values()) {
    const classifiedAlerts =
      rule.truePositives +
      rule.falsePositives +
      rule.benignPositives

    results.push({
      key: rule.key,

      ruleId: rule.ruleId,
      ruleName: rule.ruleName,
      source: rule.source,

      severity: getHighestSeverity(
        rule.severityCounts,
      ),

      severityDistribution:
        rule.severityCounts,

      totalAlerts: rule.totalAlerts,

      percentage: roundPercentage(
        rule.totalAlerts,
        alerts.length,
      ),

      uniqueSourceIps:
        rule.sourceIps.size,

      uniqueDestinationIps:
        rule.destinationIps.size,

      uniqueUsernames:
        rule.usernames.size,

      uniqueHostnames:
        rule.hostnames.size,

      truePositives:
        rule.truePositives,

      falsePositives:
        rule.falsePositives,

      benignPositives:
        rule.benignPositives,

      unclassifiedAlerts:
        rule.unclassifiedAlerts,

      falsePositiveRate:
        classifiedAlerts > 0
          ? roundPercentage(
              rule.falsePositives,
              classifiedAlerts,
            )
          : null,

      classificationCoverage:
        roundPercentage(
          classifiedAlerts,
          rule.totalAlerts,
        ),

      firstSeen:
        Number.isFinite(rule.firstSeen)
          ? new Date(
              rule.firstSeen,
            ).toISOString()
          : null,

      lastSeen:
        Number.isFinite(rule.lastSeen)
          ? new Date(
              rule.lastSeen,
            ).toISOString()
          : null,
    })
  }

  return results.sort(
    (a, b) =>
      b.totalAlerts - a.totalAlerts ||
      a.key.localeCompare(b.key),
  )
}
