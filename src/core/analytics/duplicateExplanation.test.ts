import { describe, expect, it } from 'vitest'
import { explainDuplicateGroup } from './duplicateExplanation'
import type { ExplainableGroup } from './duplicateExplanation'

const group: ExplainableGroup = {
  id: 'g1', alertIds: ['a', 'b', 'c'], representativeAlertId: 'a', isProtected: false,
  groupingValues: { ruleId: '1001', source: 'Windows Security', sourcePort: 0 },
  firstSeen: '2026-12-06T10:00:00Z', lastSeen: '2026-12-06T10:00:20Z', durationSeconds: 20,
}
const alerts = [
  { id: 'c', timestamp: '2026-12-06T10:00:20Z' },
  { id: 'b', timestamp: '2026-12-06T10:00:10Z' },
  { id: 'a', timestamp: '2026-12-06T10:00:00Z' },
  { id: 'outside', timestamp: '2026-12-06T11:00:00Z' },
]
describe('duplicate explanation', () => {
  it('displays actual grouping values including zero', () => {
    expect(explainDuplicateGroup(group, alerts).fields).toEqual([
      { field: 'ruleId', value: '1001' }, { field: 'source', value: 'Windows Security' }, { field: 'sourcePort', value: '0' },
    ])
  })
  it('uses representative ID rather than input order and ignores unrelated alerts', () => {
    const result = explainDuplicateGroup(group, alerts)
    expect([...result.offsets]).toEqual([['c', 20], ['b', 10], ['a', 0]])
    expect(result.durationSeconds).toBe(20)
    expect(result.potentialReduction).toBeCloseTo(66.6667)
  })
  it('never counts protected candidates as reducible', () => {
    const result = explainDuplicateGroup({ ...group, isProtected: true }, alerts)
    expect(result.candidates).toBe(2)
    expect(result.reducibleCandidates).toBe(0)
    expect(result.potentialReduction).toBe(0)
  })
  it('uses full group totals even when some group members are not visible', () => {
    const result = explainDuplicateGroup(group, [alerts[0]])
    expect(result.totalAlerts).toBe(3)
    expect(result.durationSeconds).toBe(20)
    expect(result.offsets.size).toBe(0)
    expect(result.representativeTimestamp).toBeNull()
  })
  it('does not invent missing fields or bounds for incomplete metadata', () => {
    const result = explainDuplicateGroup({ ...group, groupingValues: undefined, firstSeen: undefined, lastSeen: undefined, durationSeconds: undefined }, [alerts[0]])
    expect(result.fields).toEqual([])
    expect(result.durationSeconds).toBeNull()
    expect(result.firstSeen).toBeNull()
  })
  it('derives actual duration only when every group member is available', () => {
    expect(explainDuplicateGroup({ ...group, firstSeen: undefined, lastSeen: undefined, durationSeconds: undefined }, alerts).durationSeconds).toBe(20)
  })
  it('does not claim reduction for an inconsistent representative', () => {
    expect(explainDuplicateGroup({ ...group, representativeAlertId: 'missing' }, alerts).potentialReduction).toBeNull()
  })
  it('does not mutate source data', () => {
    const frozen = Object.freeze({ ...group, alertIds: Object.freeze([...group.alertIds]) })
    expect(explainDuplicateGroup(frozen, Object.freeze(alerts)).totalAlerts).toBe(3)
    expect(frozen.alertIds).toEqual(['a', 'b', 'c'])
  })
})
