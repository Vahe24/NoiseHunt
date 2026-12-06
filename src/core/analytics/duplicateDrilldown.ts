/** The minimal group information required from the existing detection engine. */
export interface DrilldownGroup {
  id: string
  alertIds: readonly string[]
  representativeAlertId: string
  isProtected: boolean
}

export type DuplicateStatus = 'representative' | 'candidate' | 'not-grouped'

export interface DuplicateMembership {
  groupId: string
  groupNumber: number
  status: Exclude<DuplicateStatus, 'not-grouped'>
  isProtected: boolean
}

/** Index the existing result, never run detection again or change its groups. */
export function indexDuplicateMembership(
  groups: readonly DrilldownGroup[],
): Map<string, DuplicateMembership> {
  const index = new Map<string, DuplicateMembership>()
  groups.forEach((group, i) => {
    for (const alertId of group.alertIds) {
      index.set(alertId, {
        groupId: group.id,
        groupNumber: i + 1,
        status: alertId === group.representativeAlertId ? 'representative' : 'candidate',
        isProtected: group.isProtected,
      })
    }
  })
  return index
}

export function getRuleDuplicateSummary(
  alerts: readonly { id: string }[],
  membership: ReadonlyMap<string, DuplicateMembership>,
) {
  const groupIds = new Set<string>()
  let representatives = 0
  let candidates = 0
  let protectedCandidates = 0
  for (const alert of alerts) {
    const item = membership.get(alert.id)
    if (!item) continue
    groupIds.add(item.groupId)
    if (item.status === 'representative') representatives++
    else {
      candidates++
      if (item.isProtected) protectedCandidates++
    }
  }
  return {
    groupIds,
    representatives,
    candidates,
    protectedCandidates,
    reducibleCandidates: candidates - protectedCandidates,
    notGrouped: alerts.length - representatives - candidates,
  }
}

export function filterRuleDuplicateAlerts<T extends { id: string }>(
  alerts: readonly T[],
  membership: ReadonlyMap<string, DuplicateMembership>,
  groupId: string | null,
  candidatesOnly: boolean,
): T[] {
  return alerts.filter((alert) => {
    const item = membership.get(alert.id)
    return (groupId === null || item?.groupId === groupId) &&
      (!candidatesOnly || item?.status === 'candidate')
  })
}
