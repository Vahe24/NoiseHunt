
import {
  describe,
  it,
  expect,
} from 'vitest'

import type {
  ImportConfig,
} from '../../types/import'

import {
  normalizeSeverity,
  normalizeClassification,
  normalizeTimestamp,
  normalizePort,
  normalizeIpAddress,
  normalizeText,
} from './valueNormalizers'

import {
  normalizeAlerts,
  generateStableRuleId,
} from './normalizeAlerts'

import {
  parseCsvFile,
} from '../parsers/csvParser'

import {
  parseJsonFile,
} from '../parsers/jsonParser'

const config: ImportConfig = {
  datasetName: 'Test Dataset',

  provider: 'generic',

  fieldMapping: {
    timestamp: 'Timestamp',

    ruleName: 'Rule',

    severity: 'Severity',

    sourceIp: 'IP',

    destinationPort: 'Port',
  },

  timestampConfig: {
    format: 'auto',

    missingTimezone: 'reject',
  },

  defaultSource: 'Test SIEM',

  preserveCustomFields: true,
}

describe('Value Normalizers', () => {
  it('normalizes textual severity', () => {
    expect(
      normalizeSeverity('HIGH'),
    ).toBe('High')

    expect(
      normalizeSeverity('informational'),
    ).toBe('Info')
  })

  it('does not guess numeric severity', () => {
    expect(
      normalizeSeverity(12),
    ).toBe('Unknown')

    expect(
      normalizeSeverity(5),
    ).toBe('Unknown')
  })

  it('normalizes analyst classification', () => {
    expect(
      normalizeClassification(
        'False Positive',
      ),
    ).toBe('false_positive')

    expect(
      normalizeClassification('TP'),
    ).toBe('true_positive')

    expect(
      normalizeClassification(undefined),
    ).toBe('unknown')
  })

  it('normalizes timestamps to UTC', () => {
    expect(
      normalizeTimestamp(
        '2026-12-06T19:00:00+04:00',
        config.timestampConfig,
      ),
    ).toBe(
      '2026-12-06T15:00:00.000Z',
    )
  })

  it('rejects timestamps without timezone', () => {
    expect(
      normalizeTimestamp(
        '2026-12-06 19:00:00',
        config.timestampConfig,
      ),
    ).toBeNull()
  })

  it('supports explicitly assumed UTC', () => {
    expect(
      normalizeTimestamp(
        '2026-12-06 19:00:00',
        {
          format: 'auto',

          missingTimezone: 'assume-utc',
        },
      ),
    ).toBe(
      '2026-12-06T19:00:00.000Z',
    )
  })

  it('normalizes Unix timestamps', () => {
    expect(
      normalizeTimestamp(
        1700000000,
        config.timestampConfig,
      ),
    ).toBe(
      '2023-11-14T22:13:20.000Z',
    )

    expect(
      normalizeTimestamp(
        1700000000000,
        config.timestampConfig,
      ),
    ).toBe(
      '2023-11-14T22:13:20.000Z',
    )
  })

  it('rejects invalid calendar dates', () => {
    expect(
      normalizeTimestamp(
        '2026-02-30T10:00:00Z',
        config.timestampConfig,
      ),
    ).toBeNull()
  })

  it('validates network ports', () => {
    expect(normalizePort('443'))
      .toBe(443)

    expect(normalizePort(0))
      .toBe(0)

    expect(normalizePort(65535))
      .toBe(65535)

    expect(normalizePort(65536))
      .toBeUndefined()

    expect(normalizePort(-1))
      .toBeUndefined()

    expect(normalizePort('abc'))
      .toBeUndefined()
  })

  it('validates IPv4 and IPv6 addresses', () => {
    expect(
      normalizeIpAddress('192.0.2.10'),
    ).toBe('192.0.2.10')

    expect(
      normalizeIpAddress(
        '2001:0db8::0001',
      ),
    ).toBe('2001:db8::1')

    expect(
      normalizeIpAddress('999.0.0.1'),
    ).toBeUndefined()

    expect(
      normalizeIpAddress('example.com'),
    ).toBeUndefined()
  })

  it('preserves leading zeros in text IDs', () => {
    expect(
      normalizeText('000123'),
    ).toBe('000123')
  })
})

describe('Alert Normalization Engine', () => {
  it('generates stable rule identifiers', () => {
    const first = generateStableRuleId(
      'Trellix ESM',
      'Failed Login',
    )

    const second = generateStableRuleId(
      'Trellix ESM',
      'Failed Login',
    )

    const different = generateStableRuleId(
      'Splunk',
      'Failed Login',
    )

    expect(first).toBe(second)

    expect(first).not.toBe(different)
  })

  it('normalizes valid CSV alerts', async () => {
    const file = new File(
      [
        'Timestamp,Rule,Severity,IP,Port\n' +
        '2026-12-06T10:00:00Z,Failed Login,HIGH,192.0.2.10,443',
      ],

      'alerts.csv',
    )

    const parsed =
      await parseCsvFile(file)

    const result = normalizeAlerts(
      parsed,
      config,
      'test-dataset',
    )

    expect(result.acceptedRows).toBe(1)

    expect(result.rejectedRows).toBe(0)

    expect(result.alerts[0]).toMatchObject({
      datasetId: 'test-dataset',

      ruleName: 'Failed Login',

      source: 'Test SIEM',

      severity: 'High',

      sourceIp: '192.0.2.10',

      destinationPort: 443,

      classification: 'unknown',
    })
  })

  it('rejects invalid timestamps', async () => {
    const file = new File(
      [
        'Timestamp,Rule,Severity,IP,Port\n' +
        'invalid,Failed Login,High,192.0.2.10,443',
      ],

      'alerts.csv',
    )

    const parsed =
      await parseCsvFile(file)

    const result = normalizeAlerts(
      parsed,
      config,
      'test-dataset',
    )

    expect(result.acceptedRows).toBe(0)

    expect(result.rejectedRows).toBe(1)

    expect(result.issues[0]?.code)
      .toBe('INVALID_TIMESTAMP')
  })

  it('preserves alerts with invalid optional fields', async () => {
    const file = new File(
      [
        'Timestamp,Rule,Severity,IP,Port\n' +
        '2026-12-06T10:00:00Z,Failed Login,12,invalid,99999',
      ],

      'alerts.csv',
    )

    const parsed =
      await parseCsvFile(file)

    const result = normalizeAlerts(
      parsed,
      config,
      'test-dataset',
    )

    expect(result.acceptedRows).toBe(1)

    expect(result.rejectedRows).toBe(0)

    expect(result.alerts[0]?.severity)
      .toBe('Unknown')

    expect(result.alerts[0]?.sourceIp)
      .toBeUndefined()

    expect(result.alerts[0]?.destinationPort)
      .toBeUndefined()

    expect(result.totalIssues).toBe(3)
  })

  it('preserves raw and custom fields', async () => {
    const file = new File(
      [
        'Timestamp,Rule,Severity,IP,Port,Department\n' +
        '2026-12-06T10:00:00Z,Failed Login,High,192.0.2.10,443,IT',
      ],

      'alerts.csv',
    )

    const parsed =
      await parseCsvFile(file)

    const result = normalizeAlerts(
      parsed,
      config,
      'test-dataset',
    )

    const alert = result.alerts[0]!

    expect(alert.raw.Severity)
      .toBe('High')

    expect(alert.raw.Port)
      .toBe('443')

    expect(alert.customFields?.Department)
      .toBe('IT')

    expect(alert.customFields?.Severity)
      .toBeUndefined()
  })

  it('normalizes nested JSON alerts', async () => {
    const file = new File(
      [
        JSON.stringify([
          {
            timestamp:
              '2026-12-06T10:00:00Z',

            rule: {
              id: '0005710',

              description: 'Failed SSH',

              level: 12,
            },

            data: {
              srcip: '192.0.2.10',
            },
          },
        ]),
      ],

      'alerts.json',
    )

    const parsed =
      await parseJsonFile(file)

    const jsonConfig: ImportConfig = {
      ...config,

      provider: 'wazuh',

      defaultSource: 'Wazuh',

      fieldMapping: {
        timestamp: '/timestamp',

        ruleId: '/rule/id',

        ruleName: '/rule/description',

        severity: '/rule/level',

        sourceIp: '/data/srcip',
      },
    }

    const result = normalizeAlerts(
      parsed,
      jsonConfig,
      'test-json',
    )

    expect(result.acceptedRows).toBe(1)

    expect(result.alerts[0]).toMatchObject({
      ruleId: '0005710',

      ruleName: 'Failed SSH',

      severity: 'Unknown',

      originalSeverity: '12',

      sourceIp: '192.0.2.10',

      source: 'Wazuh',
    })
  })

  it('counts parser and normalization rejections together', async () => {
    const file = new File(
      [
        'Timestamp,Rule,Severity,IP,Port\n' +
        '2026-12-06T10:00:00Z,Failed Login,High,192.0.2.10,443\n' +
        'invalid,Failed Login,High,192.0.2.10,443\n' +
        'Broken Row',
      ],

      'alerts.csv',
    )

    const parsed = await parseCsvFile(
      file,
      {
        delimiter: ',',
      },
    )

    const result = normalizeAlerts(
      parsed,
      config,
      'test-dataset',
    )

    expect(result.totalRows).toBe(3)

    expect(result.acceptedRows).toBe(1)

    expect(result.rejectedRows).toBe(2)

    expect(result.totalIssues).toBe(2)
  })
})
