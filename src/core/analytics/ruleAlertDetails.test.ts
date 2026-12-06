import { describe, expect, it } from 'vitest'
import type { NormalizedAlert } from '../../types/alert'
import { getRuleAlerts } from './ruleAlertDetails'

function makeAlert(overrides: Partial<NormalizedAlert> = {}): NormalizedAlert {
  return {
    id: 'dataset:1',
    datasetId: 'dataset',
    timestamp: '2026-12-06T10:00:00.000Z',
    ruleId: '1001',
    ruleName: 'Failed Authentication',
    source: 'Windows Security',
    severity: 'Medium',
    classification: 'unknown',
    raw: {},
    ...overrides,
  }
}

const rule = { source: 'Windows Security', ruleId: '1001' }

describe('getRuleAlerts', () => {
  it('returns all records with the same source and rule ID', () => {
    const alerts = [makeAlert(), makeAlert({ id: 'dataset:2' })]
    expect(getRuleAlerts(alerts, rule)).toEqual(alerts)
  })

  it('does not mix equal rule IDs from different sources', () => {
    const first = makeAlert()
    expect(getRuleAlerts([first, makeAlert({ source: 'Linux Auth' })], rule)).toEqual([first])
  })

  it('does not mix equal rule names with different IDs', () => {
    const first = makeAlert()
    expect(getRuleAlerts([first, makeAlert({ ruleId: '1002' })], rule)).toEqual([first])
  })

  it('uses rule identity rather than the display name', () => {
    const renamed = makeAlert({ ruleName: 'Renamed rule' })
    expect(getRuleAlerts([renamed], rule)).toEqual([renamed])
  })

  it('returns an empty result when no records match', () => {
    expect(getRuleAlerts([], rule)).toEqual([])
    expect(getRuleAlerts([makeAlert({ ruleId: '2000' })], rule)).toEqual([])
  })

  it('preserves input order and does not mutate the input', () => {
    const first = Object.freeze(makeAlert({ id: 'dataset:3' }))
    const second = Object.freeze(makeAlert({ id: 'dataset:1' }))
    const input = Object.freeze([first, second])
    const result = getRuleAlerts(input, rule)
    expect(result).toEqual([first, second])
    expect(result).not.toBe(input)
    expect(input).toEqual([first, second])
  })
})
