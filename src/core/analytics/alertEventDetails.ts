export interface AlertEventViews {
  raw: string | null
  normalized: string | null
}

function formatJson(value: unknown): string | null {
  try {
    return JSON.stringify(value, null, 2) ?? null
  } catch {
    return null
  }
}

/** Raw is the parsed source record, not the original file bytes. */
export function getAlertEventViews<T extends { raw: Record<string, unknown> }>(
  alert: T,
): AlertEventViews {
  const { raw, ...normalized } = alert
  return { raw: formatJson(raw), normalized: formatJson(normalized) }
}
