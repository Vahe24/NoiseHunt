import { describe, expect, it } from 'vitest'
import { getAlertEventViews } from './alertEventDetails'

const alert = {
  id: 'dataset:2',
  timestamp: '2026-12-06T10:00:00.000Z',
  ruleId: '1001',
  classification: 'unknown',
  sourcePort: 0,
  hostname: undefined,
  customFields: { count: 0, enabled: false },
  raw: { 'Last Time': '2026-12-06T10:00:00Z', 'Signature ID': '1001', nested: { values: [0, false, null] } },
}

describe('alert event details', () => {
  it('preserves original column names and nested values', () => {
    expect(JSON.parse(getAlertEventViews(alert).raw!)).toEqual(alert.raw)
  })
  it('excludes raw from the normalized view without losing normalized fields', () => {
    const { raw, hostname, ...expected } = alert
    expect(JSON.parse(getAlertEventViews(alert).normalized!)).toEqual(expected)
    expect(raw).toBe(alert.raw)
    expect(hostname).toBeUndefined()
  })
  it('preserves zero, false and unknown without inventing optional fields', () => {
    const normalized = JSON.parse(getAlertEventViews(alert).normalized!)
    expect(normalized.sourcePort).toBe(0)
    expect(normalized.customFields.enabled).toBe(false)
    expect(normalized.classification).toBe('unknown')
    expect(normalized).not.toHaveProperty('hostname')
  })
  it('keeps empty raw records empty', () => {
    expect(getAlertEventViews({ ...alert, raw: {} }).raw).toBe('{}')
  })
  it('preserves untrusted markup as text', () => {
    const message = '<img src=x onerror=alert(1)>'
    expect(JSON.parse(getAlertEventViews({ ...alert, raw: { message } }).raw!).message).toBe(message)
  })
  it('does not mutate frozen input', () => {
    const frozen = Object.freeze({ ...alert, raw: Object.freeze({ ...alert.raw }) })
    const before = JSON.stringify(frozen)
    getAlertEventViews(frozen)
    expect(JSON.stringify(frozen)).toBe(before)
  })
  it('reports a serialization failure without losing the other view', () => {
    const raw: Record<string, unknown> = {}
    raw.self = raw
    const views = getAlertEventViews({ ...alert, raw })
    expect(views.raw).toBeNull()
    expect(JSON.parse(views.normalized!).id).toBe(alert.id)
  })
})
