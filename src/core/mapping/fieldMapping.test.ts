
import {
  describe,
  it,
  expect,
} from 'vitest'

import {
  normalizeFieldName,
  suggestFieldMapping,
  updateFieldMapping,
  validateFieldMapping,
  getMappedFieldValue,
} from './fieldMapping'

describe('Field Mapping Engine', () => {
  it('normalizes different header formats', () => {
    expect(
      normalizeFieldName('Source IP'),
    ).toBe('sourceip')

    expect(
      normalizeFieldName('source_ip'),
    ).toBe('sourceip')

    expect(
      normalizeFieldName('SOURCE.IP'),
    ).toBe('sourceip')
  })

  it('automatically maps CSV headers', () => {
    const result = suggestFieldMapping(
      [
        'Last Time',
        'Alert Name',
        'Severity',
        'Src IP',
        'Dst IP',
        'Username',
      ],

      'csv',
    )

    expect(result.mapping).toMatchObject({
      timestamp: 'Last Time',

      ruleName: 'Alert Name',

      severity: 'Severity',

      sourceIp: 'Src IP',

      destinationIp: 'Dst IP',

      username: 'Username',
    })

    expect(result.matchedFields).toBe(6)
  })

  it('maps nested JSON Pointer fields', () => {
    const result = suggestFieldMapping(
      [
        '/timestamp',
        '/rule/id',
        '/rule/description',
        '/rule/level',
        '/data/srcip',
        '/agent/name',
      ],

      'json',
    )

    expect(result.mapping).toMatchObject({
      timestamp: '/timestamp',

      ruleId: '/rule/id',

      ruleName: '/rule/description',

      severity: '/rule/level',

      sourceIp: '/data/srcip',

      hostname: '/agent/name',
    })
  })

  it('does not guess ambiguous mappings', () => {
    const result = suggestFieldMapping(
      [
        'src_ip',
        'Source IP',
      ],

      'csv',
    )

    expect(
      result.mapping.sourceIp,
    ).toBeUndefined()

    const suggestion =
      result.suggestions.find(
        (item) => item.field === 'sourceIp',
      )

    expect(suggestion?.status)
      .toBe('ambiguous')

    expect(suggestion?.candidates)
      .toHaveLength(2)
  })

  it('does not map unknown fields', () => {
    const result = suggestFieldMapping(
      ['unrecognizedColumn'],

      'csv',
    )

    expect(result.mapping).toEqual({})

    expect(result.matchedFields).toBe(0)
  })

  it('supports manual field assignment', () => {
    const mapping = updateFieldMapping(
      {},

      'sourceIp',

      'Custom IP Field',

      ['Custom IP Field'],
    )

    expect(mapping.sourceIp)
      .toBe('Custom IP Field')
  })

  it('supports removing a mapping', () => {
    const mapping = updateFieldMapping(
      {
        severity: 'Severity',
      },

      'severity',

      null,

      ['Severity'],
    )

    expect(mapping.severity)
      .toBeUndefined()
  })

  it('rejects nonexistent source columns', () => {
    expect(() =>
      updateFieldMapping(
        {},

        'sourceIp',

        'Missing Header',

        ['Source IP'],
      ),
    ).toThrow('Unknown source field')
  })

  it('validates required fields', () => {
    const result = validateFieldMapping(
      {},

      [],
    )

    expect(result.isValid).toBe(false)

    expect(result.errors).toHaveLength(3)
  })

  it('accepts a configured default source', () => {
    const result = validateFieldMapping(
      {
        timestamp: 'Time',

        ruleName: 'Rule',
      },

      ['Time', 'Rule'],

      'Trellix ESM',
    )

    expect(result.isValid).toBe(true)
  })

  it('warns when severity is not mapped', () => {
    const result = validateFieldMapping(
      {
        timestamp: 'Time',

        ruleId: 'Rule ID',

        source: 'Source',
      },

      ['Time', 'Rule ID', 'Source'],
    )

    expect(result.isValid).toBe(true)

    expect(result.warnings).toContain(
      'Severity is not mapped. Alerts will use Unknown severity.',
    )
  })

  it('warns when a source column is reused', () => {
    const result = validateFieldMapping(
      {
        timestamp: 'Time',

        ruleName: 'Rule',

        source: 'Source',

        sourceIp: 'IP',

        destinationIp: 'IP',
      },

      ['Time', 'Rule', 'Source', 'IP'],
    )

    expect(result.isValid).toBe(true)

    expect(
      result.warnings.some(
        (warning) =>
          warning.includes(
            'assigned to multiple fields',
          ),
      ),
    ).toBe(true)
  })

  it('reads mapped CSV values', () => {
    const value = getMappedFieldValue(
      {
        'Src IP': '192.0.2.10',
      },

      {
        sourceIp: 'Src IP',
      },

      'sourceIp',

      'csv',
    )

    expect(value).toBe('192.0.2.10')
  })

  it('reads mapped nested JSON values', () => {
    const value = getMappedFieldValue(
      {
        rule: {
          id: '5710',
          level: 5,
        },
      },

      {
        severity: '/rule/level',
      },

      'severity',

      'json',
    )

    expect(value).toBe(5)
  })

  it('does not read inherited CSV properties', () => {
    const record = Object.create({
      'Src IP': '192.0.2.10',
    })

    const value = getMappedFieldValue(
      record,

      {
        sourceIp: 'Src IP',
      },

      'sourceIp',

      'csv',
    )

    expect(value).toBeUndefined()
  })
})
