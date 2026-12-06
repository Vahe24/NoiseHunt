
import type { NormalizedAlert } from '../../types/alert'
import type { AlertFilters } from '../../types/filters'
import type { VolumeInterval } from '../../types/analytics'
import type { DuplicateDetectionConfig } from '../../types/duplicates'
import type { StormDetectionConfig } from '../../types/storms'

import { filterAlerts } from './filterAlerts'
import { calculateSeverityDistribution } from './severityAnalytics'
import { calculateAlertVolume } from './volumeAnalytics'
import { calculateAlertStatistics } from './alertStatistics'
import { calculateRuleAnalytics } from './ruleAnalytics'
import { detectDuplicates } from './duplicateDetection'
import { detectAlertStorms } from './stormDetection'

export interface DashboardAnalyticsOptions {
  filters?: AlertFilters

  referenceTime?: number

  volumeInterval?: VolumeInterval

  duplicateConfig?: DuplicateDetectionConfig

  stormConfig?: StormDetectionConfig
}

export function calculateDashboardAnalytics(
  alerts: readonly NormalizedAlert[],
  options: DashboardAnalyticsOptions = {},
) {
  // 1. Apply global filters

  const filteredAlerts = filterAlerts(
    alerts,
    options.filters,
    options.referenceTime,
  )

  // 2. Calculate severity distribution

  const severityDistribution =
    calculateSeverityDistribution(
      filteredAlerts,
    )

  // 3. Calculate alert volume

  const alertVolume = calculateAlertVolume(
    filteredAlerts,
    options.volumeInterval ?? 'day',
  )

  // 4. Calculate general statistics

  const statistics = calculateAlertStatistics(
    filteredAlerts,
    alertVolume,
  )

  // 5. Calculate rule analytics

  const ruleAnalytics =
    calculateRuleAnalytics(filteredAlerts)

  // 6. Detect duplicate candidates

  const duplicates = detectDuplicates(
    filteredAlerts,
    options.duplicateConfig,
  )

  // 7. Detect alert storms

  const storms = detectAlertStorms(
    filteredAlerts,
    options.stormConfig,
  )

  // 8. Count duplicates per detection rule

  const alertsById = new Map(
    filteredAlerts.map(
      (alert) => [alert.id, alert] as const,
    ),
  )

  const duplicatesByRule =
    new Map<string, number>()

  for (const group of duplicates.groups) {
    for (const alertId of group.alertIds) {
      if (
        alertId === group.representativeAlertId
      ) {
        continue
      }

      const alert = alertsById.get(alertId)

      if (!alert) {
        continue
      }

      const key = JSON.stringify([
        alert.source,
        alert.ruleId,
      ])

      duplicatesByRule.set(
        key,
        (duplicatesByRule.get(key) ?? 0) + 1,
      )
    }
  }

  // 9. Prepare Top Alert Rules

  const topRules = ruleAnalytics
    .slice(0, 10)
    .map((rule) => ({
      id: rule.key,

      ruleId: rule.ruleId,

      name: rule.ruleName,

      source: rule.source,

      severity: rule.severity,

      alerts: rule.totalAlerts,

      duplicates:
        duplicatesByRule.get(rule.key) ?? 0,

      percentage: rule.percentage,
    }))

  // 10. Prepare dashboard metrics

  const metrics = {
    totalAlerts: statistics.totalAlerts,

    activeRules: statistics.activeRules,

    duplicateCandidates:
      duplicates.duplicateCandidates,

    alertStorms: storms.totalStorms,

    potentialReduction:
      duplicates.potentialReduction,
  }

  return {
    metrics,

    severityDistribution,

    alertVolume,

    topRules,

    statistics,

    ruleAnalytics,

    duplicates,

    storms,

    filteredAlerts,

    originalAlertCount: alerts.length,

    filteredAlertCount:
      filteredAlerts.length,
  }
}

export type DashboardAnalytics = ReturnType<
  typeof calculateDashboardAnalytics
>
