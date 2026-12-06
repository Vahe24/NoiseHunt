import type { DrilldownGroup, DuplicateMembership } from './duplicateDrilldown'

interface AlertSeverity {
  id: string
  severity: string
}

/** Protection is authoritative only when supplied by the detector. */
export function getGroupProtectionDetails(
  group: DrilldownGroup,
  dashboardAlerts: readonly AlertSeverity[],
) {
  const ids = new Set(group.alertIds)
  const seen = new Set<string>()
  const severityCounts = new Map<string, number>()
  for (const alert of dashboardAlerts) {
    if (!ids.has(alert.id) || seen.has(alert.id)) continue
    seen.add(alert.id)
    severityCounts.set(alert.severity, (severityCounts.get(alert.severity) ?? 0) + 1)
  }
  const candidates = ids.has(group.representativeAlertId) ? ids.size - 1 : null
  return {
    isProtected: group.isProtected,
    totalAlerts: ids.size,
    availableAlerts: seen.size,
    missingAlerts: ids.size - seen.size,
    severityCounts: [...severityCounts].sort(([a], [b]) => a.localeCompare(b)),
    protectedCandidates: candidates === null ? null : group.isProtected ? candidates : 0,
    reducibleCandidates: candidates === null ? null : group.isProtected ? 0 : candidates,
  }
}

/** Apply only a display filter; keep group membership and order unchanged. */
export function filterProtectedAlerts<T extends { id: string }>(
  alerts: readonly T[],
  membership: ReadonlyMap<string, DuplicateMembership>,
  protectedOnly: boolean,
): readonly T[] {
  return protectedOnly ? alerts.filter((alert) => membership.get(alert.id)?.isProtected === true) : alerts
}
