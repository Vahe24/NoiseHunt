import { describe, expect, it } from 'vitest'
import { indexDuplicateMembership, getRuleDuplicateSummary, filterRuleDuplicateAlerts } from './duplicateDrilldown'
import type { DrilldownGroup } from './duplicateDrilldown'

const groups: readonly DrilldownGroup[] = [
  { id: 'g1', alertIds: ['a', 'b', 'c'], representativeAlertId: 'a', isProtected: false },
  { id: 'g2', alertIds: ['d', 'e'], representativeAlertId: 'd', isProtected: true },
]
const alerts = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id }))
const index = indexDuplicateMembership(groups)

describe('duplicate drilldown', () => {
  it('uses the engine representative even when alert order differs', () => {
    const result = indexDuplicateMembership([{ ...groups[0], alertIds: ['c', 'b', 'a'] }])
    expect(result.get('a')?.status).toBe('representative')
    expect(result.get('c')?.status).toBe('candidate')
  })
  it('labels every grouped alert and leaves other alerts ungrouped', () => {
    expect(index.size).toBe(5)
    expect(index.get('b')).toEqual({ groupId: 'g1', groupNumber: 1, status: 'candidate', isProtected: false })
    expect(index.has('f')).toBe(false)
  })
  it('counts groups and candidates without treating protected candidates as reducible', () => {
    const summary = getRuleDuplicateSummary(alerts, index)
    expect(summary).toEqual({ groupIds: new Set(['g1', 'g2']), representatives: 2, candidates: 3, protectedCandidates: 1, reducibleCandidates: 2, notGrouped: 1 })
  })
  it('does not count representatives outside the selected rule', () => {
    const summary = getRuleDuplicateSummary([{ id: 'b' }], index)
    expect(summary.representatives).toBe(0)
    expect(summary.candidates).toBe(1)
    expect(summary.groupIds.size).toBe(1)
  })
  it('filters groups and candidates while preserving alert order', () => {
    expect(filterRuleDuplicateAlerts(alerts, index, 'g1', false).map(a => a.id)).toEqual(['a', 'b', 'c'])
    expect(filterRuleDuplicateAlerts(alerts, index, 'g1', true).map(a => a.id)).toEqual(['b', 'c'])
    expect(filterRuleDuplicateAlerts(alerts, index, null, true).map(a => a.id)).toEqual(['b', 'c', 'e'])
  })
  it('returns all alerts when no filter is applied, even without groups', () => {
    const empty = indexDuplicateMembership([])
    expect(filterRuleDuplicateAlerts(alerts, empty, null, false)).toEqual(alerts)
    expect(filterRuleDuplicateAlerts(alerts, empty, null, true)).toEqual([])
    expect(getRuleDuplicateSummary(alerts, empty).notGrouped).toBe(6)
  })
  it('does not mutate alerts or group definitions', () => {
    const input = Object.freeze([Object.freeze({ id: 'b' })])
    const group = Object.freeze({ ...groups[0], alertIds: Object.freeze([...groups[0].alertIds]) })
    const result = indexDuplicateMembership(Object.freeze([group]))
    expect(filterRuleDuplicateAlerts(input, result, null, false)).toEqual(input)
    expect(group.alertIds).toEqual(['a', 'b', 'c'])
  })
})
