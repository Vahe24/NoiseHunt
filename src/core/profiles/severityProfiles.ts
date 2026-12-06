import type { Severity } from '../../types/alert'
import { normalizeSeverity, normalizeText } from '../normalization/valueNormalizers'

export type SeverityScale = 'text' | 'wazuh-level'

export function normalizeProfileSeverity(
  value: unknown,
  scale: SeverityScale = 'text',
): Severity {
  const textual = normalizeSeverity(value)
  if (textual !== 'Unknown' || scale !== 'wazuh-level') {
    return textual
  }

  const text = normalizeText(value)
  if (!text || !/^\d+$/.test(text)) return 'Unknown'

  const level = Number(text)
  // Wazuh 4.x to 5.x rule migration severity mapping.
  // Level 0 is ignored in Wazuh; retain imported records as Unknown.
  if (!Number.isInteger(level) || level < 1 || level > 16) return 'Unknown'
  if (level >= 14) return 'Critical'
  if (level >= 10) return 'High'
  if (level >= 7) return 'Medium'
  if (level >= 4) return 'Low'
  return 'Info'
}
