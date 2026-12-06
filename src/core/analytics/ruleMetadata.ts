/** Report explicitly supplied metadata, never reconstruct a SIEM rule from events. */
export interface RuleMetadataAlert {
  raw: Record<string, unknown>
  mitreTactic?: string
  mitreTechnique?: string
}

const FIELDS = [
  { key: 'description', label: 'Rule Description', aliases: ['Rule Description', 'ruleDescription', 'rule_description'] },
  { key: 'logic', label: 'Detection Logic', aliases: ['Detection Logic', 'Rule Logic', 'ruleLogic', 'rule_logic', 'detectionLogic', 'detection_logic', 'Rule Query', 'ruleQuery', 'rule_query'] },
  { key: 'type', label: 'Rule Type', aliases: ['Rule Type', 'ruleType', 'rule_type'] },
  { key: 'threshold', label: 'Threshold', aliases: ['Rule Threshold', 'ruleThreshold', 'rule_threshold'] },
  { key: 'window', label: 'Time Window', aliases: ['Rule Time Window', 'ruleTimeWindow', 'rule_time_window'] },
  { key: 'tactic', label: 'MITRE Tactic', aliases: [] },
  { key: 'technique', label: 'MITRE Technique', aliases: [] },
] as const

export interface RuleMetadataField {
  key: typeof FIELDS[number]['key']
  label: string
  values: { value: string; alertCount: number }[]
  populatedAlerts: number
  hasAdditionalValues: boolean
}

function asText(value: unknown, allowNumber = false): string | undefined {
  if (typeof value === 'string') return value.trim() || undefined
  if (allowNumber && typeof value === 'number' && Number.isFinite(value)) return String(value)
  return undefined
}

/** Input must already be scoped to one rule and the active dataset/dashboard filters. */
export function getRuleMetadata(alerts: readonly RuleMetadataAlert[]): RuleMetadataField[] {
  return FIELDS.map(({ key, label, aliases }) => {
    const values = new Map<string, number>()
    let populatedAlerts = 0
    let hasAdditionalValues = false
    for (const alert of alerts) {
      const found = new Set<string>()
      if (key === 'tactic' || key === 'technique') {
        const value = asText(key === 'tactic' ? alert.mitreTactic : alert.mitreTechnique)
        if (value) found.add(value)
      } else {
        for (const alias of aliases) {
          if (!Object.prototype.hasOwnProperty.call(alert.raw, alias)) continue
          const value = asText(alert.raw[alias], key === 'threshold' || key === 'window')
          if (value) found.add(value)
        }
      }
      if (found.size) populatedAlerts += 1
      for (const value of found) {
        const count = values.get(value)
        if (count !== undefined) values.set(value, count + 1)
        else if (values.size < 3) values.set(value, 1)
        else hasAdditionalValues = true
      }
    }
    return { key, label, values: Array.from(values, ([value, alertCount]) => ({ value, alertCount })), populatedAlerts, hasAdditionalValues }
  })
}
