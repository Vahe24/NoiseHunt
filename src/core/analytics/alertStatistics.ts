
import type {
  NormalizedAlert,
} from '../../types/alert'

import type {
  AlertStatistics,
  AlertVolumePoint,
} from '../../types/analytics'

const HOUR_MS = 60 * 60 * 1000

export function calculateAlertStatistics(
  alerts: readonly NormalizedAlert[],
  volume: readonly AlertVolumePoint[] = [],
): AlertStatistics {
  const rules = new Set<string>()
  const sources = new Set<string>()

  let criticalAlerts = 0
  let highAlerts = 0
  let timedAlerts = 0

  let minTimestamp = Infinity
  let maxTimestamp = -Infinity

  for (const alert of alerts) {
    rules.add(
      JSON.stringify([
        alert.source,
        alert.ruleId,
      ]),
    )

    sources.add(alert.source)

    if (alert.severity === 'Critical') {
      criticalAlerts++
    }

    if (alert.severity === 'High') {
      highAlerts++
    }

    const timestamp = Date.parse(
      alert.timestamp,
    )

    if (Number.isFinite(timestamp)) {
      timedAlerts++

      minTimestamp = Math.min(
        minTimestamp,
        timestamp,
      )

      maxTimestamp = Math.max(
        maxTimestamp,
        timestamp,
      )
    }
  }

  const hasTimeRange =
    Number.isFinite(minTimestamp) &&
    Number.isFinite(maxTimestamp)

  const durationHours = hasTimeRange
    ? Math.max(
        (maxTimestamp - minTimestamp) /
          HOUR_MS,
        1,
      )
    : 0

  const durationDays =
    durationHours / 24

  let peakVolume = 0

  let peakTimestamp: string | null = null

  for (const point of volume) {
    if (point.alerts > peakVolume) {
      peakVolume = point.alerts
      peakTimestamp = point.timestamp
    }
  }

  return {
    totalAlerts: alerts.length,

    activeRules: rules.size,

    activeSources: sources.size,

    criticalAlerts,

    highAlerts,

    averageAlertsPerHour:
      durationHours > 0
        ? Number(
            (
              timedAlerts / durationHours
            ).toFixed(2),
          )
        : 0,

    averageAlertsPerDay:
      durationDays > 0
        ? Number(
            (
              timedAlerts / durationDays
            ).toFixed(2),
          )
        : 0,

    peakVolume,

    peakTimestamp,

    startTime: hasTimeRange
      ? new Date(minTimestamp).toISOString()
      : null,

    endTime: hasTimeRange
      ? new Date(maxTimestamp).toISOString()
      : null,
  }
}
