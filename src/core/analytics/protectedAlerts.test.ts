import { describe, expect, it } from 'vitest'
import { indexDuplicateMembership } from './duplicateDrilldown'
import { filterProtectedAlerts, getGroupProtectionDetails } from './protectedAlerts'

const group = { id: 'g1', alertIds: ['a', 'b', 'c'], representativeAlertId: 'a', isProtected: true }
const alerts = [{ id: 'a', severity: 'Critical' }, { id: 'b', severity: 'Medium' }, { id: 'c', severity: 'Unknown' }, { id: 'd', severity: 'High' }]

describe('protected alerts', () => {
  it('uses detector protection for the whole group, including lower severity members', () => {
    expect(getGroupProtectionDetails(group, alerts)).toEqual({ isProtected: true, totalAlerts: 3, availableAlerts: 3, missingAlerts: 0, severityCounts: [['Critical', 1], ['Medium', 1], ['Unknown', 1]], protectedCandidates: 2, reducibleCandidates: 0 })
  })
  it('does not infer protection from severity when the detector says otherwise', () => {
    expect(getGroupProtectionDetails({ ...group, isProtected: false }, alerts)).toMatchObject({ isProtected: false, protectedCandidates: 0, reducibleCandidates: 2 })
  })
  it('does not count unrelated alerts or duplicate IDs', () => {
    expect(getGroupProtectionDetails(group, [...alerts, alerts[0]]).availableAlerts).toBe(3)
  })
  it('reports missing group members without claiming complete severity evidence', () => {
    expect(getGroupProtectionDetails(group, [alerts[0]])).toMatchObject({ availableAlerts: 1, missingAlerts: 2, severityCounts: [['Critical', 1]] })
  })
  it('does not report candidate counts when the representative is missing from membership', () => {
    expect(getGroupProtectionDetails({ ...group, representativeAlertId: 'missing' }, alerts)).toMatchObject({ protectedCandidates: null, reducibleCandidates: null })
  })
  it('filters all protected members including the representative, excluding unrelated high alerts', () => {
    const index = indexDuplicateMembership([group])
    expect(filterProtectedAlerts(alerts, index, true).map(a => a.id)).toEqual(['a', 'b', 'c'])
  })
  it('composes with candidate-only filtering and keeps order', () => {
    const index = indexDuplicateMembership([group])
    expect(filterProtectedAlerts([alerts[2], alerts[1]], index, true).map(a => a.id)).toEqual(['c', 'b'])
  })
  it('leaves inputs unchanged and returns everything when disabled', () => {
    const input = Object.freeze([...alerts])
    expect(filterProtectedAlerts(input, indexDuplicateMembership([group]), false)).toBe(input)
    expect(input).toHaveLength(4)
  })
})
