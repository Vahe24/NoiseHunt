
import type {
  NormalizedAlert,
  Severity,
} from '../../types/alert'

import type {
  DuplicateDetectionConfig,
  DuplicateDetectionResult,
  DuplicateGroupingField,
  DuplicateGroup,
} from '../../types/duplicates'

import {
  defaultDuplicateConfig,
} from '../../types/duplicates'

import {
  SEVERITY_ORDER,
} from './severityAnalytics'

interface TimedAlert {
  alert: NormalizedAlert
  timestamp: number
}

interface FingerprintBucket {
  fingerprint: string

  groupingValues: Record<string, string>

  alerts: TimedAlert[]
}

function createFingerprint(
  alert: NormalizedAlert,
  fields: readonly DuplicateGroupingField[],
): {
  fingerprint: string
  groupingValues: Record<string, string>
} | null {
  const groupingValues: Record<string, string> = {}

  const parts: [string, string][] = [
    ['datasetId', alert.datasetId],
  ]

  for (const field of fields) {
    const value = alert[field]

    if (
      value === undefined ||
      value === null ||
      String(value).trim() === ''
    ) {
      return null
    }

    const normalized = String(value).trim()

    groupingValues[field] = normalized

    parts.push([field, normalized])
  }

  return {
    fingerprint: JSON.stringify(parts),
    groupingValues,
  }
}

function getHighestSeverity(
  alerts: readonly TimedAlert[],
): Severity {
  const severities = new Set(
    alerts.map((item) => item.alert.severity),
  )

  for (const severity of SEVERITY_ORDER) {
    if (severities.has(severity)) {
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

function validateConfig(
  config: DuplicateDetectionConfig,
): void {
  if (config.groupingFields.length === 0) {
    throw new Error(
      'At least one grouping field is required.',
    )
  }

  if (
    !Number.isFinite(config.windowSeconds) ||
    config.windowSeconds <= 0
  ) {
    throw new Error(
      'Time window must be greater than zero.',
    )
  }

  if (
    !Number.isSafeInteger(config.minimumGroupSize) ||
    config.minimumGroupSize < 2
  ) {
    throw new Error(
      'Minimum group size must be at least 2.',
    )
  }
}

export function detectDuplicates(
  alerts: readonly NormalizedAlert[],
  config: DuplicateDetectionConfig =
    defaultDuplicateConfig,
): DuplicateDetectionResult {
  validateConfig(config)

  const fields = [
    ...new Set(config.groupingFields),
  ].sort()

  const windowMs =
    config.windowSeconds * 1000

  const protectedSeverities = new Set(
    config.protectedSeverities,
  )

  const buckets = new Map<
    string,
    FingerprintBucket
  >()

  let skippedAlerts = 0
  let protectedAlerts = 0

  // Step 1: Build fingerprint buckets

  for (const alert of alerts) {
    if (
      protectedSeverities.has(alert.severity)
    ) {
      protectedAlerts++
    }

    const timestamp = Date.parse(
      alert.timestamp,
    )

    if (!Number.isFinite(timestamp)) {
      skippedAlerts++
      continue
    }

    const result = createFingerprint(
      alert,
      fields,
    )

    if (!result) {
      skippedAlerts++
      continue
    }

    let bucket = buckets.get(
      result.fingerprint,
    )

    if (!bucket) {
      bucket = {
        fingerprint: result.fingerprint,

        groupingValues:
          result.groupingValues,

        alerts: [],
      }

      buckets.set(
        result.fingerprint,
        bucket,
      )
    }

    bucket.alerts.push({
      alert,
      timestamp,
    })
  }

  const groups: DuplicateGroup[] = []

  // Step 2: Create a duplicate group

  function addGroup(
    bucket: FingerprintBucket,
    items: TimedAlert[],
  ): void {
    if (
      items.length < config.minimumGroupSize
    ) {
      return
    }

    const first = items[0]!
    const last = items[items.length - 1]!

    const isProtected = items.some(
      (item) =>
        protectedSeverities.has(
          item.alert.severity,
        ),
    )

    const duplicateCandidates =
      items.length - 1

    const reducibleAlerts = isProtected
      ? 0
      : duplicateCandidates

    groups.push({
      id: JSON.stringify([
        bucket.fingerprint,
        first.alert.id,
      ]),

      fingerprint: bucket.fingerprint,

      ruleId: first.alert.ruleId,
      ruleName: first.alert.ruleName,
      source: first.alert.source,

      severity: getHighestSeverity(items),

      groupingValues:
        bucket.groupingValues,

      firstSeen:
        new Date(first.timestamp).toISOString(),

      lastSeen:
        new Date(last.timestamp).toISOString(),

      durationSeconds:
        (last.timestamp - first.timestamp) / 1000,

      totalAlerts: items.length,

      duplicateCandidates,

      representativeAlertId:
        first.alert.id,

      alertIds: items.map(
        (item) => item.alert.id,
      ),

      isProtected,

      potentialReduction: roundPercentage(
        reducibleAlerts,
        items.length,
      ),
    })
  }

  // Step 3: Apply time-window grouping

  for (const bucket of buckets.values()) {
    bucket.alerts.sort(
      (a, b) =>
        a.timestamp - b.timestamp ||
        a.alert.id.localeCompare(b.alert.id),
    )

    let currentGroup: TimedAlert[] = []

    let groupStart = 0

    for (const item of bucket.alerts) {
      if (currentGroup.length === 0) {
        currentGroup = [item]

        groupStart = item.timestamp

        continue
      }

      if (
        item.timestamp - groupStart <= windowMs
      ) {
        currentGroup.push(item)
      } else {
        addGroup(
          bucket,
          currentGroup,
        )

        currentGroup = [item]

        groupStart = item.timestamp
      }
    }

    addGroup(
      bucket,
      currentGroup,
    )
  }

  // Step 4: Calculate global statistics

  let groupedAlerts = 0
  let duplicateCandidates = 0
  let reducibleAlerts = 0

  for (const group of groups) {
    groupedAlerts += group.totalAlerts

    duplicateCandidates +=
      group.duplicateCandidates

    if (!group.isProtected) {
      reducibleAlerts +=
        group.duplicateCandidates
    }
  }

  groups.sort(
    (a, b) =>
      b.duplicateCandidates -
      a.duplicateCandidates ||
      a.id.localeCompare(b.id),
  )

  return {
    totalAlerts: alerts.length,

    totalGroups: groups.length,

    groupedAlerts,

    duplicateCandidates,

    protectedAlerts,

    skippedAlerts,

    reducibleAlerts,

    remainingAlerts:
      alerts.length - reducibleAlerts,

    potentialReduction: roundPercentage(
      reducibleAlerts,
      alerts.length,
    ),

    groups,
  }
}
