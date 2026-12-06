import { describe, expect, it } from 'vitest'
import { getRuleMetadata } from './ruleMetadata'

const field = (raw: Record<string, unknown>[], key: string) => getRuleMetadata(raw.map(record => ({ raw: record }))).find(item => item.key === key)

describe('rule metadata', () => {
  it('does not invent a definition from event names or messages', () => {
    expect(getRuleMetadata([{ raw: { 'Alert Name': 'Failed Authentication', message: 'failure', rule: { description: 'name only' } } }]).every(item => item.populatedAlerts === 0)).toBe(true)
  })
  it('reads explicit descriptions and logic', () => {
    expect(field([{ 'Rule Description': 'Example' }], 'description')?.values).toEqual([{ value: 'Example', alertCount: 1 }])
    expect(field([{ rule_logic: 'example condition' }], 'logic')?.values[0].value).toBe('example condition')
  })
  it('counts coverage and deduplicates aliases per alert', () => {
    expect(field([{ ruleDescription: 'A', 'Rule Description': 'A' }, {}, { rule_description: 'A' }], 'description')).toMatchObject({ populatedAlerts: 2, values: [{ value: 'A', alertCount: 2 }] })
  })
  it('keeps conflicting supplied definitions separate', () => {
    expect(field([{ ruleLogic: 'A', rule_query: 'B' }], 'logic')?.values.map(item => item.value)).toEqual(['A', 'B'])
  })
  it('bounds displayed distinct values and reports additional variants', () => {
    expect(field(['A', 'B', 'C', 'D', 'A'].map(ruleLogic => ({ ruleLogic })), 'logic')).toMatchObject({ populatedAlerts: 5, hasAdditionalValues: true, values: [{ value: 'A', alertCount: 2 }, { value: 'B', alertCount: 1 }, { value: 'C', alertCount: 1 }] })
  })
  it('reads mapped MITRE data without inference', () => {
    const fields = getRuleMetadata([{ raw: {}, mitreTactic: 'Credential Access', mitreTechnique: 'T1110' }])
    expect(fields.find(item => item.key === 'technique')?.values[0].value).toBe('T1110')
    expect(fields.find(item => item.key === 'tactic')?.values[0].value).toBe('Credential Access')
  })
  it('preserves explicit numeric thresholds without assigning units', () => {
    expect(field([{ ruleThreshold: 5, ruleTimeWindow: '60 seconds' }], 'threshold')?.values[0].value).toBe('5')
    expect(field([{ ruleTimeWindow: '60 seconds' }], 'window')?.values[0].value).toBe('60 seconds')
  })
  it('ignores inherited and unsupported values and leaves input unchanged', () => {
    const raw = Object.freeze(Object.assign(Object.create({ ruleLogic: 'inherited' }), { ruleDescription: {}, ruleThreshold: Infinity }))
    expect(getRuleMetadata([{ raw }]).every(item => item.populatedAlerts === 0)).toBe(true)
    expect(Object.isFrozen(raw)).toBe(true)
  })
})
