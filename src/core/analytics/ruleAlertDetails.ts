import type { NormalizedAlert } from '../../types/alert'

export interface RuleAlertIdentity {
  source: string
  ruleId: string
}

/** Select only alerts in the dashboard's current filtered result. */
export function getRuleAlerts(
  alerts: readonly NormalizedAlert[],
  rule: RuleAlertIdentity,
): NormalizedAlert[] {
  return alerts.filter((alert) =>
    alert.source === rule.source && alert.ruleId === rule.ruleId,
  )
}
