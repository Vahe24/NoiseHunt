import type { DrilldownGroup } from './duplicateDrilldown'

/** Extra metadata from the detector, not inferred from alert names. */
export interface ExplainableGroup extends DrilldownGroup {
  groupingValues?: unknown
  firstSeen?: unknown
  lastSeen?: unknown
  durationSeconds?: unknown
}

interface AlertTime {
  id: string
  timestamp: string
}

function parseTime(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const time = Date.parse(value)
  return Number.isFinite(time) ? time : null
}

function matchingFields(value: unknown): { field: string; value: string }[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return []
  return Object.entries(value).flatMap(([field, entry]) =>
    typeof entry === 'string' || typeof entry === 'boolean' ||
      (typeof entry === 'number' && Number.isFinite(entry))
      ? [{ field, value: String(entry) }]
      : [],
  )
}

/** Explain a single existing group. No detection or mutation takes place. */
export function explainDuplicateGroup(
  group: ExplainableGroup,
  dashboardAlerts: readonly AlertTime[],
) {
  const ids = new Set(group.alertIds)
  const timestamps = new Map<string, number>()
  for (const alert of dashboardAlerts) {
    if (!ids.has(alert.id)) continue
    const time = parseTime(alert.timestamp)
    if (time !== null) timestamps.set(alert.id, time)
  }
  const representativeTime = timestamps.get(group.representativeAlertId) ?? null
  const offsets = new Map<string, number>()
  if (representativeTime !== null) {
    for (const [id, time] of timestamps) {
      offsets.set(id, (time - representativeTime) / 1000)
    }
  }
  // Prefer the engine's group bounds; only derive missing bounds if all members are available.
  let first = parseTime(group.firstSeen)
  let last = parseTime(group.lastSeen)
  if (ids.size > 0 && timestamps.size === ids.size) {
    let minimum = Infinity
    let maximum = -Infinity
    for (const time of timestamps.values()) {
      minimum = Math.min(minimum, time)
      maximum = Math.max(maximum, time)
    }
    first ??= minimum
    last ??= maximum
  }
  const durationSeconds = typeof group.durationSeconds === 'number' &&
    Number.isFinite(group.durationSeconds) && group.durationSeconds >= 0
    ? group.durationSeconds
    : first !== null && last !== null && last >= first ? (last - first) / 1000 : null
  const totalAlerts = ids.size
  // Do not claim a reduction if the engine representative is missing from its membership.
  const candidates = ids.has(group.representativeAlertId) ? totalAlerts - 1 : null
  const reducibleCandidates = candidates === null ? null : group.isProtected ? 0 : candidates
  return {
    fields: matchingFields(group.groupingValues),
    firstSeen: first === null ? null : new Date(first).toISOString(),
    lastSeen: last === null ? null : new Date(last).toISOString(),
    durationSeconds,
    representativeTimestamp: representativeTime === null ? null : new Date(representativeTime).toISOString(),
    offsets,
    totalAlerts,
    candidates,
    reducibleCandidates,
    potentialReduction: reducibleCandidates === null || totalAlerts === 0
      ? null : reducibleCandidates / totalAlerts * 100,
    isProtected: group.isProtected,
  }
}
