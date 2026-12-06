
import type {
  Severity,
  AlertClassification,
} from '../../types/alert'

import type {
  ImportTimestampConfig,
} from '../../types/import'

// Normalize text values

export function normalizeText(
  value: unknown,
): string | undefined {
  if (typeof value === 'string') {
    return value.trim() || undefined
  }

  if (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    (
      !Number.isInteger(value) ||
      Number.isSafeInteger(value)
    )
  ) {
    return String(value)
  }

  return undefined
}

// Normalize severity

export function normalizeSeverity(
  value: unknown,
): Severity {
  const normalized =
    normalizeText(value)?.toLowerCase()

  switch (normalized) {
    case 'critical':
    case 'crit':
      return 'Critical'

    case 'high':
      return 'High'

    case 'medium':
    case 'moderate':
      return 'Medium'

    case 'low':
      return 'Low'

    case 'info':
    case 'information':
    case 'informational':
      return 'Info'

    default:
      return 'Unknown'
  }
}

// Normalize analyst classification

export function normalizeClassification(
  value: unknown,
): AlertClassification {
  const normalized = normalizeText(value)
    ?.toLowerCase()
    .replace(/[\s-]+/g, '_')

  switch (normalized) {
    case 'true_positive':
    case 'tp':
      return 'true_positive'

    case 'false_positive':
    case 'fp':
      return 'false_positive'

    case 'benign_positive':
    case 'bp':
      return 'benign_positive'

    default:
      return 'unknown'
  }
}

// Normalize network ports

export function normalizePort(
  value: unknown,
): number | undefined {
  const text = normalizeText(value)

  if (
    !text ||
    !/^\d+$/.test(text)
  ) {
    return undefined
  }

  const port = Number(text)

  if (
    !Number.isInteger(port) ||
    port < 0 ||
    port > 65535
  ) {
    return undefined
  }

  return port
}

// Normalize IPv4 and IPv6 addresses

export function normalizeIpAddress(
  value: unknown,
): string | undefined {
  if (typeof value !== 'string') {
    return undefined
  }

  const text = value.trim()

  if (!text) {
    return undefined
  }

  // IPv4

  if (!text.includes(':')) {
    const parts = text.split('.')

    if (parts.length !== 4) {
      return undefined
    }

    const valid = parts.every(
      (part) =>
        /^(0|[1-9]\d{0,2})$/.test(part) &&
        Number(part) <= 255,
    )

    return valid
      ? parts.join('.')
      : undefined
  }

  // IPv6

  if (!/^[0-9a-fA-F:.]+$/.test(text)) {
    return undefined
  }

  try {
    const url = new URL(
      `http://[${text}]/`,
    )

    return url.hostname
      .slice(1, -1)
      .toLowerCase()
  } catch {
    return undefined
  }
}

// Normalize network protocol

export function normalizeProtocol(
  value: unknown,
): string | undefined {
  return normalizeText(value)
    ?.toUpperCase()
}

// Normalize MITRE fields

export function normalizeTextList(
  value: unknown,
): string | undefined {
  if (!Array.isArray(value)) {
    return normalizeText(value)
  }

  const values = value
    .map(normalizeText)
    .filter(
      (item): item is string =>
        item !== undefined,
    )

  return values.length > 0
    ? [...new Set(values)].join(', ')
    : undefined
}

// Convert Unix timestamps

function normalizeUnixTimestamp(
  value: number,

  unit:
    | 'unix-seconds'
    | 'unix-milliseconds',
): string | null {
  const milliseconds =
    unit === 'unix-seconds'
      ? Math.round(value * 1000)
      : value

  if (!Number.isSafeInteger(milliseconds)) {
    return null
  }

  const date = new Date(milliseconds)

  return Number.isFinite(date.getTime())
    ? date.toISOString()
    : null
}

// Strict ISO-style timestamp validation

function normalizeIsoTimestamp(
  value: string,

  config: ImportTimestampConfig,
): string | null {
  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})[Tt ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?([Zz]|[+-]\d{2}:?\d{2})?$/,
  )

  if (!match) {
    return null
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hour = Number(match[4])
  const minute = Number(match[5])
  const second = Number(match[6] ?? 0)

  const fraction = (match[7] ?? '')
    .padEnd(3, '0')
    .slice(0, 3)

  let timezone = match[8]

  const leapYear =
    year % 4 === 0 &&
    (
      year % 100 !== 0 ||
      year % 400 === 0
    )

  const daysInMonth = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ]

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > (daysInMonth[month - 1] ?? 0) ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null
  }

  if (!timezone) {
    if (
      config.missingTimezone === 'reject'
    ) {
      return null
    }

    timezone = 'Z'
  }

  timezone = timezone.toUpperCase()

  if (timezone !== 'Z') {
    const offset = timezone
      .slice(1)
      .replace(':', '')

    const offsetHour = Number(
      offset.slice(0, 2),
    )

    const offsetMinute = Number(
      offset.slice(2, 4),
    )

    if (
      offsetHour > 23 ||
      offsetMinute > 59
    ) {
      return null
    }

    timezone =
      `${timezone[0]}` +
      `${offset.slice(0, 2)}:` +
      `${offset.slice(2, 4)}`
  }

  const iso =
    `${match[1]}-${match[2]}-${match[3]}` +
    `T${match[4]}:${match[5]}:` +
    `${String(second).padStart(2, '0')}` +
    `.${fraction}${timezone}`

  const timestamp = Date.parse(iso)

  return Number.isFinite(timestamp)
    ? new Date(timestamp).toISOString()
    : null
}

// Main timestamp normalizer

export function normalizeTimestamp(
  value: unknown,

  config: ImportTimestampConfig,
): string | null {
  const text = normalizeText(value)

  if (!text) {
    return null
  }

  if (
    config.format === 'unix-seconds' ||
    config.format === 'unix-milliseconds'
  ) {
    if (
      !/^-?\d+(?:\.\d+)?$/.test(text)
    ) {
      return null
    }

    return normalizeUnixTimestamp(
      Number(text),
      config.format,
    )
  }

  if (
    config.format === 'auto' &&
    /^-?\d+(?:\.\d+)?$/.test(text)
  ) {
    const numericValue = Number(text)

    const absoluteValue =
      Math.abs(numericValue)

    // Common 10-digit Unix seconds

    if (
      absoluteValue >= 1_000_000_000 &&
      absoluteValue < 10_000_000_000
    ) {
      return normalizeUnixTimestamp(
        numericValue,
        'unix-seconds',
      )
    }

    // Common 13-digit Unix milliseconds

    if (
      absoluteValue >= 1_000_000_000_000 &&
      absoluteValue < 10_000_000_000_000
    ) {
      return normalizeUnixTimestamp(
        numericValue,
        'unix-milliseconds',
      )
    }

    // Ambiguous numeric timestamp

    return null
  }

  return normalizeIsoTimestamp(
    text,
    config,
  )
}
