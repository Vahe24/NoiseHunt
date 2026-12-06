
import type {
  NormalizedAlert,
} from '../../types/alert'

import type {
  AlertVolumePoint,
  VolumeInterval,
} from '../../types/analytics'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
const WEEK_MS = 7 * DAY_MS

function getIntervalSize(
  interval: VolumeInterval,
): number {
  switch (interval) {
    case 'hour':
      return HOUR_MS

    case 'week':
      return WEEK_MS

    case 'day':
    default:
      return DAY_MS
  }
}

function getBucketTimestamp(
  timestamp: number,
  interval: VolumeInterval,
): number {
  const date = new Date(timestamp)

  if (interval === 'hour') {
    date.setUTCMinutes(0, 0, 0)
    return date.getTime()
  }

  date.setUTCHours(0, 0, 0, 0)

  if (interval === 'week') {
    const day = date.getUTCDay()

    const offset = (day + 6) % 7

    date.setUTCDate(
      date.getUTCDate() - offset,
    )
  }

  return date.getTime()
}

function formatBucketLabel(
  timestamp: number,
  interval: VolumeInterval,
): string {
  const date = new Date(timestamp)

  if (interval === 'hour') {
    return date.toISOString().slice(0, 16)
      .replace('T', ' ')
  }

  return date.toISOString().slice(0, 10)
}

export function calculateAlertVolume(
  alerts: readonly NormalizedAlert[],
  interval: VolumeInterval = 'day',
): AlertVolumePoint[] {
  const buckets = new Map<number, number>()

  let minTimestamp = Infinity
  let maxTimestamp = -Infinity

  for (const alert of alerts) {
    const timestamp = Date.parse(
      alert.timestamp,
    )

    if (!Number.isFinite(timestamp)) {
      continue
    }

    const bucket = getBucketTimestamp(
      timestamp,
      interval,
    )

    buckets.set(
      bucket,
      (buckets.get(bucket) ?? 0) + 1,
    )

    minTimestamp = Math.min(
      minTimestamp,
      bucket,
    )

    maxTimestamp = Math.max(
      maxTimestamp,
      bucket,
    )
  }

  if (buckets.size === 0) {
    return []
  }

  const step = getIntervalSize(interval)

  const bucketCount =
    Math.floor(
      (maxTimestamp - minTimestamp) / step,
    ) + 1

  if (bucketCount > 10000) {
    throw new Error(
      'Too many time buckets. Select a larger interval.',
    )
  }

  const result: AlertVolumePoint[] = []

  for (
    let timestamp = minTimestamp;
    timestamp <= maxTimestamp;
    timestamp += step
  ) {
    result.push({
      date: formatBucketLabel(
        timestamp,
        interval,
      ),

      timestamp:
        new Date(timestamp).toISOString(),

      alerts:
        buckets.get(timestamp) ?? 0,
    })
  }

  return result
}
