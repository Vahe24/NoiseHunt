
import type {
  NormalizedAlert,
  Severity,
} from '../../types/alert'

import type {
  SeverityDistribution,
} from '../../types/analytics'

export const SEVERITY_ORDER: readonly Severity[] = [
  'Critical',
  'High',
  'Medium',
  'Low',
  'Info',
  'Unknown',
]

export const SEVERITY_COLORS: Record<Severity, string> = {
  Critical: '#ef4444',
  High: '#f97316',
  Medium: '#eab308',
  Low: '#3b82f6',
  Info: '#6b7280',
  Unknown: '#a78bfa',
}

export function calculateSeverityDistribution(
  alerts: readonly NormalizedAlert[],
): SeverityDistribution[] {
  const counts: Record<Severity, number> = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
    Info: 0,
    Unknown: 0,
  }

  for (const alert of alerts) {
    counts[alert.severity]++
  }

  const total = alerts.length

  return SEVERITY_ORDER.map((severity) => ({
    name: severity,

    value: counts[severity],

    percentage:
      total > 0
        ? Number(
            (
              (counts[severity] / total) *
              100
            ).toFixed(2),
          )
        : 0,

    color: SEVERITY_COLORS[severity],
  }))
}
