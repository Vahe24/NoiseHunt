
import type {
  NormalizedAlert,
} from '../../types/alert'

import type {
  AlertStorm,
  StormDetectionConfig,
  StormDetectionMethod,
  StormDetectionResult,
  StormRuleContribution,
  StormVolumePoint,
} from '../../types/storms'

import {
  defaultStormConfig,
} from '../../types/storms'

const MINUTE_MS = 60 * 1000

interface AlertBucket {
  timestamp: number
  alerts: NormalizedAlert[]
}

interface DetectedBucket {
  bucket: AlertBucket
  methods: StormDetectionMethod[]
}

function percentage(
  value: number,
  total: number,
): number {
  return total > 0
    ? Number(
        ((value / total) * 100).toFixed(2),
      )
    : 0
}

function validateConfig(
  config: StormDetectionConfig,
): void {
  if (
    !Number.isSafeInteger(config.windowMinutes) ||
    config.windowMinutes < 1
  ) {
    throw new Error(
      'Window size must be a positive integer.',
    )
  }

  if (
    !Number.isSafeInteger(config.staticThreshold) ||
    config.staticThreshold < 1
  ) {
    throw new Error(
      'Static threshold must be at least 1.',
    )
  }

  if (
    !Number.isSafeInteger(config.baselineWindows) ||
    config.baselineWindows < 1
  ) {
    throw new Error(
      'Baseline windows must be at least 1.',
    )
  }

  if (
    !Number.isFinite(config.dynamicMultiplier) ||
    config.dynamicMultiplier <= 1
  ) {
    throw new Error(
      'Dynamic multiplier must be greater than 1.',
    )
  }

  if (
    !Number.isSafeInteger(
      config.minimumDynamicThreshold,
    ) ||
    config.minimumDynamicThreshold < 1
  ) {
    throw new Error(
      'Minimum dynamic threshold must be at least 1.',
    )
  }
}

function calculateRuleContributions(
  alerts: readonly NormalizedAlert[],
): StormRuleContribution[] {
  const rules = new Map<
    string,
    StormRuleContribution
  >()

  for (const alert of alerts) {
    const key = JSON.stringify([
      alert.source,
      alert.ruleId,
    ])

    let rule = rules.get(key)

    if (!rule) {
      rule = {
        ruleId: alert.ruleId,
        ruleName: alert.ruleName,
        source: alert.source,
        totalAlerts: 0,
        percentage: 0,
      }

      rules.set(key, rule)
    }

    rule.totalAlerts++
  }

  return [...rules.values()]
    .map((rule) => ({
      ...rule,

      percentage: percentage(
        rule.totalAlerts,
        alerts.length,
      ),
    }))
    .sort(
      (a, b) =>
        b.totalAlerts - a.totalAlerts,
    )
}

function createStorm(
  detected: readonly DetectedBucket[],
  windowMs: number,
): AlertStorm {
  const first = detected[0]!
  const last = detected[detected.length - 1]!

  const alerts = detected.flatMap(
    (item) => item.bucket.alerts,
  )

  const methods = new Set<
    StormDetectionMethod
  >()

  const sources = new Set<string>()

  let peak = first.bucket

  let criticalAlerts = 0
  let highAlerts = 0

  for (const item of detected) {
    for (const method of item.methods) {
      methods.add(method)
    }

    if (
      item.bucket.alerts.length >
      peak.alerts.length
    ) {
      peak = item.bucket
    }
  }

  for (const alert of alerts) {
    sources.add(alert.source)

    if (alert.severity === 'Critical') {
      criticalAlerts++
    }

    if (alert.severity === 'High') {
      highAlerts++
    }
  }

  const rules =
    calculateRuleContributions(alerts)

  const start = first.bucket.timestamp

  const end =
    last.bucket.timestamp + windowMs

  return {
    id: `storm-${windowMs}-${start}`,

    startTime:
      new Date(start).toISOString(),

    endTime:
      new Date(end).toISOString(),

    durationMinutes:
      (end - start) / MINUTE_MS,

    totalAlerts: alerts.length,

    peakAlerts: peak.alerts.length,

    peakTimestamp:
      new Date(
        peak.timestamp,
      ).toISOString(),

    affectedRules: rules.length,

    affectedSources: sources.size,

    criticalAlerts,

    highAlerts,

    detectionMethods: [...methods],

    topRules: rules.slice(0, 10),

    alertIds: alerts.map(
      (alert) => alert.id,
    ),
  }
}

export function detectAlertStorms(
  alerts: readonly NormalizedAlert[],

  config: StormDetectionConfig =
    defaultStormConfig,
): StormDetectionResult {
  validateConfig(config)

  const windowMs =
    config.windowMinutes * MINUTE_MS

  const buckets = new Map<
    number,
    AlertBucket
  >()

  let minTimestamp = Infinity
  let maxTimestamp = -Infinity

  let skippedAlerts = 0

  // Step 1: Build time buckets

  for (const alert of alerts) {
    const timestamp = Date.parse(
      alert.timestamp,
    )

    if (!Number.isFinite(timestamp)) {
      skippedAlerts++
      continue
    }

    const bucketTimestamp =
      Math.floor(timestamp / windowMs) *
      windowMs

    let bucket = buckets.get(
      bucketTimestamp,
    )

    if (!bucket) {
      bucket = {
        timestamp: bucketTimestamp,
        alerts: [],
      }

      buckets.set(
        bucketTimestamp,
        bucket,
      )
    }

    bucket.alerts.push(alert)

    minTimestamp = Math.min(
      minTimestamp,
      bucketTimestamp,
    )

    maxTimestamp = Math.max(
      maxTimestamp,
      bucketTimestamp,
    )
  }

  if (buckets.size === 0) {
    return {
      totalAlerts: alerts.length,

      totalStorms: 0,

      stormAlerts: 0,

      stormAlertPercentage: 0,

      skippedAlerts,

      storms: [],

      timeline: [],
    }
  }

  const bucketCount =
    Math.floor(
      (maxTimestamp - minTimestamp) /
        windowMs,
    ) + 1

  if (bucketCount > 100000) {
    throw new Error(
      'Too many storm detection windows. Increase the window size.',
    )
  }

  const timeline: StormVolumePoint[] = []

  const storms: AlertStorm[] = []

  const history: number[] = []

  let historySum = 0

  let currentStorm: DetectedBucket[] = []

  // Step 2: Analyze each time window

  for (
    let timestamp = minTimestamp;
    timestamp <= maxTimestamp;
    timestamp += windowMs
  ) {
    const bucket =
      buckets.get(timestamp) ?? {
        timestamp,
        alerts: [],
      }

    const count = bucket.alerts.length

    // Baseline uses previous windows only

    const baseline =
      history.length >= config.baselineWindows
        ? historySum / history.length
        : null

    const dynamicThreshold =
      baseline !== null
        ? Math.max(
            config.minimumDynamicThreshold,

            Math.ceil(
              baseline *
                config.dynamicMultiplier,
            ),
          )
        : null

    const methods: StormDetectionMethod[] = []

    // Static detection

    if (
      config.mode !== 'dynamic' &&
      count >= config.staticThreshold
    ) {
      methods.push('static')
    }

    // Dynamic detection

    if (
      config.mode !== 'static' &&
      dynamicThreshold !== null &&
      count >= dynamicThreshold
    ) {
      methods.push('dynamic')
    }

    const isStorm = methods.length > 0

    timeline.push({
      timestamp:
        new Date(timestamp).toISOString(),

      alerts: count,

      baseline:
        baseline !== null
          ? Number(baseline.toFixed(2))
          : null,

      staticThreshold:
        config.staticThreshold,

      dynamicThreshold,

      isStorm,

      detectionMethods: methods,
    })

    // Step 3: Merge consecutive storm windows

    if (isStorm) {
      currentStorm.push({
        bucket,
        methods,
      })
    } else if (currentStorm.length > 0) {
      storms.push(
        createStorm(
          currentStorm,
          windowMs,
        ),
      )

      currentStorm = []
    }

    // Step 4: Update rolling baseline

    history.push(count)

    historySum += count

    if (
      history.length >
      config.baselineWindows
    ) {
      historySum -= history.shift() ?? 0
    }
  }

  // Final unfinished storm

  if (currentStorm.length > 0) {
    storms.push(
      createStorm(
        currentStorm,
        windowMs,
      ),
    )
  }

  const stormAlerts = storms.reduce(
    (sum, storm) =>
      sum + storm.totalAlerts,
    0,
  )

  return {
    totalAlerts: alerts.length,

    totalStorms: storms.length,

    stormAlerts,

    stormAlertPercentage: percentage(
      stormAlerts,
      alerts.length,
    ),

    skippedAlerts,

    storms,

    timeline,
  }
}
