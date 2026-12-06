
import type { NormalizedAlert } from '../../types/alert'
import type { AlertFilters } from '../../types/filters'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

function normalize(value: string): string {
  return value.trim().toLowerCase()
}

function createStringSet(
  values?: readonly string[],
): Set<string> | null {
  if (!values?.length) {
    return null
  }

  const normalized = values
    .map(normalize)
    .filter(Boolean)

  return normalized.length > 0
    ? new Set(normalized)
    : null
}

function matchesString(
  value: string | undefined,
  allowed: Set<string> | null,
): boolean {
  if (!allowed) {
    return true
  }

  return value !== undefined &&
    allowed.has(normalize(value))
}

function matchesNumber(
  value: number | undefined,
  allowed: Set<number> | null,
): boolean {
  if (!allowed) {
    return true
  }

  return value !== undefined && allowed.has(value)
}

function parseDate(value: string): number {
  const timestamp = Date.parse(value)

  if (!Number.isFinite(timestamp)) {
    throw new Error(`Invalid filter date: ${value}`)
  }

  return timestamp
}

function resolveTimeRange(
  filters: AlertFilters,
  referenceTime: number,
): {
  start: number | null
  end: number | null
} {
  switch (filters.timeRange) {
    case '24h':
      return {
        start: referenceTime - 24 * HOUR_MS,
        end: referenceTime,
      }

    case '7d':
      return {
        start: referenceTime - 7 * DAY_MS,
        end: referenceTime,
      }

    case '30d':
      return {
        start: referenceTime - 30 * DAY_MS,
        end: referenceTime,
      }

    case 'custom': {
      const start = filters.startTime
        ? parseDate(filters.startTime)
        : null

      const end = filters.endTime
        ? parseDate(filters.endTime)
        : null

      if (
        start !== null &&
        end !== null &&
        start > end
      ) {
        throw new Error(
          'Start time cannot be after end time.',
        )
      }

      return { start, end }
    }

    case 'all':
    default:
      return {
        start: null,
        end: null,
      }
  }
}

function matchesSearch(
  alert: NormalizedAlert,
  search: string,
): boolean {
  if (!search) {
    return true
  }

  const searchableFields = [
    alert.id,
    alert.originalId,
    alert.timestamp,
    alert.ruleId,
    alert.ruleName,
    alert.severity,
    alert.originalSeverity,
    alert.source,
    alert.vendor,
    alert.product,
    alert.sourceIp,
    alert.destinationIp,
    alert.sourcePort,
    alert.destinationPort,
    alert.protocol,
    alert.username,
    alert.hostname,
    alert.category,
    alert.action,
    alert.message,
    alert.eventId,
    alert.mitreTactic,
    alert.mitreTechnique,
    alert.classification,
  ]

  return searchableFields.some(
    (value) =>
      value !== undefined &&
      normalize(String(value)).includes(search),
  )
}

export function filterAlerts(
  alerts: readonly NormalizedAlert[],
  filters: AlertFilters = {},
  referenceTime = Date.now(),
): NormalizedAlert[] {
  if (!Number.isFinite(referenceTime)) {
    throw new Error('Invalid reference time.')
  }

  const { start, end } = resolveTimeRange(
    filters,
    referenceTime,
  )

  const severities = createStringSet(filters.severities)
  const ruleIds = createStringSet(filters.ruleIds)
  const ruleNames = createStringSet(filters.ruleNames)

  const sources = createStringSet(filters.sources)
  const vendors = createStringSet(filters.vendors)
  const products = createStringSet(filters.products)

  const sourceIps = createStringSet(filters.sourceIps)

  const destinationIps = createStringSet(
    filters.destinationIps,
  )

  const protocols = createStringSet(filters.protocols)
  const usernames = createStringSet(filters.usernames)
  const hostnames = createStringSet(filters.hostnames)

  const categories = createStringSet(filters.categories)
  const actions = createStringSet(filters.actions)

  const classifications = createStringSet(
    filters.classifications,
  )

  const sourcePorts = filters.sourcePorts?.length
    ? new Set(filters.sourcePorts)
    : null

  const destinationPorts = filters.destinationPorts?.length
    ? new Set(filters.destinationPorts)
    : null

  const search = normalize(filters.search ?? '')

  return alerts.filter((alert) => {
    // Time range filtering

    if (start !== null || end !== null) {
      const timestamp = Date.parse(alert.timestamp)

      if (!Number.isFinite(timestamp)) {
        return false
      }

      if (start !== null && timestamp < start) {
        return false
      }

      if (end !== null && timestamp > end) {
        return false
      }
    }

    // Detection filtering

    if (!matchesString(alert.severity, severities)) {
      return false
    }

    if (!matchesString(alert.ruleId, ruleIds)) {
      return false
    }

    if (!matchesString(alert.ruleName, ruleNames)) {
      return false
    }

    // Data source filtering

    if (!matchesString(alert.source, sources)) {
      return false
    }

    if (!matchesString(alert.vendor, vendors)) {
      return false
    }

    if (!matchesString(alert.product, products)) {
      return false
    }

    // Network filtering

    if (!matchesString(alert.sourceIp, sourceIps)) {
      return false
    }

    if (
      !matchesString(
        alert.destinationIp,
        destinationIps,
      )
    ) {
      return false
    }

    if (!matchesNumber(alert.sourcePort, sourcePorts)) {
      return false
    }

    if (
      !matchesNumber(
        alert.destinationPort,
        destinationPorts,
      )
    ) {
      return false
    }

    if (!matchesString(alert.protocol, protocols)) {
      return false
    }

    // Identity and endpoint filtering

    if (!matchesString(alert.username, usernames)) {
      return false
    }

    if (!matchesString(alert.hostname, hostnames)) {
      return false
    }

    // Event filtering

    if (!matchesString(alert.category, categories)) {
      return false
    }

    if (!matchesString(alert.action, actions)) {
      return false
    }

    // Analyst classification

    if (
      !matchesString(
        alert.classification,
        classifications,
      )
    ) {
      return false
    }

    // Global search

    if (!matchesSearch(alert, search)) {
      return false
    }

    return true
  })
}
