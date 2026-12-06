
import {
  describe,
  it,
  expect,
} from 'vitest'

import {
  parseJsonFile,
  getJsonFieldValue,
} from './jsonParser'

function createJsonFile(
  content: string,
  fileName = 'alerts.json',
): File {
  return new File(
    [content],
    fileName,
    {
      type: 'application/json',
    },
  )
}

describe('JSON Parser', () => {
  it('parses standard JSON arrays', async () => {
    const file = createJsonFile(
      JSON.stringify([
        {
          rule: 'Malware Detection',
          severity: 'Critical',
        },
        {
          rule: 'Failed Login',
          severity: 'Medium',
        },
      ]),
    )

    const result =
      await parseJsonFile(file)

    expect(result.totalRows).toBe(2)

    expect(result.rows).toHaveLength(2)

    expect(result.rejectedRows).toBe(0)

    expect(result.headers).toContain(
      '/rule',
    )
  })

  it('parses wrapped alert arrays', async () => {
    const file = createJsonFile(
      JSON.stringify({
        alerts: [
          {
            rule: 'Malware Detection',
          },
        ],
      }),
    )

    const result =
      await parseJsonFile(file)

    expect(result.rows).toHaveLength(1)

    expect(result.rows[0]?.data.rule)
      .toBe('Malware Detection')
  })

  it('supports nested JSON fields', async () => {
    const file = createJsonFile(
      JSON.stringify([
        {
          rule: {
            id: '5710',
            description: 'Failed SSH',
          },
          data: {
            srcip: '192.0.2.10',
          },
        },
      ]),
    )

    const result =
      await parseJsonFile(file)

    expect(result.headers).toContain(
      '/rule/id',
    )

    expect(result.headers).toContain(
      '/data/srcip',
    )

    expect(
      getJsonFieldValue(
        result.rows[0]!.data,
        '/rule/id',
      ),
    ).toBe('5710')
  })

  it('supports single JSON objects', async () => {
    const file = createJsonFile(
      JSON.stringify({
        rule: 'Direct RDP',
        severity: 'High',
      }),
    )

    const result =
      await parseJsonFile(file)

    expect(result.rows).toHaveLength(1)
  })

  it('parses NDJSON files', async () => {
    const file = createJsonFile(
      '{"rule":"Failed Login"}\n' +
      '{"rule":"Malware Detection"}',

      'alerts.ndjson',
    )

    const result =
      await parseJsonFile(file)

    expect(result.totalRows).toBe(2)

    expect(result.rows).toHaveLength(2)
  })

  it('rejects malformed NDJSON records', async () => {
    const file = createJsonFile(
      '{"rule":"Failed Login"}\n' +
      '{"invalid":\n' +
      '{"rule":"Malware Detection"}',

      'alerts.jsonl',
    )

    const result =
      await parseJsonFile(file)

    expect(result.totalRows).toBe(3)

    expect(result.rows).toHaveLength(2)

    expect(result.rejectedRows).toBe(1)

    expect(result.issues[0]?.code)
      .toBe('PARSE_ERROR')
  })

  it('preserves original nested structures', async () => {
    const original = {
      rule: {
        id: '000123',
        level: 12,
      },
      tags: [
        'authentication',
        'security',
      ],
    }

    const file = createJsonFile(
      JSON.stringify([original]),
    )

    const result =
      await parseJsonFile(file)

    expect(
      result.rows[0]?.data,
    ).toEqual(original)
  })

  it('rejects non-object records', async () => {
    const file = createJsonFile(
      JSON.stringify([
        { rule: 'Valid Alert' },
        null,
        123,
        'Invalid Alert',
      ]),
    )

    const result =
      await parseJsonFile(file)

    expect(result.totalRows).toBe(4)

    expect(result.rows).toHaveLength(1)

    expect(result.rejectedRows).toBe(3)
  })

  it('rejects unsafe property names', async () => {
    const file = createJsonFile(
      '[{"rule":"Test","__proto__":{"admin":true}}]',
    )

    const result =
      await parseJsonFile(file)

    expect(result.rows).toHaveLength(0)

    expect(result.rejectedRows).toBe(1)
  })

  it('supports explicit record paths', async () => {
    const file = createJsonFile(
      JSON.stringify({
        response: {
          securityEvents: [
            { rule: 'Test Alert' },
          ],
        },
      }),
    )

    const result =
      await parseJsonFile(file, {
        recordPath: [
          'response',
          'securityEvents',
        ],
      })

    expect(result.rows).toHaveLength(1)
  })

  it('rejects ambiguous record arrays', async () => {
    const file = createJsonFile(
      JSON.stringify({
        alerts: [{ rule: 'A' }],
        events: [{ rule: 'B' }],
      }),
    )

    await expect(
      parseJsonFile(file),
    ).rejects.toThrow(
      'Multiple JSON record arrays',
    )
  })

  it('supports escaped JSON Pointer keys', async () => {
    const file = createJsonFile(
      JSON.stringify({
        'source/ip': '192.0.2.10',
        'test~field': 'value',
      }),
    )

    const result =
      await parseJsonFile(file)

    const record = result.rows[0]!.data

    expect(
      getJsonFieldValue(
        record,
        '/source~1ip',
      ),
    ).toBe('192.0.2.10')

    expect(
      getJsonFieldValue(
        record,
        '/test~0field',
      ),
    ).toBe('value')
  })

  it('rejects invalid JSON syntax', async () => {
    const file = createJsonFile(
      '{"rule": invalid}',
    )

    await expect(
      parseJsonFile(file),
    ).rejects.toThrow(
      'Invalid JSON syntax',
    )
  })

  it('rejects empty JSON arrays', async () => {
    const file = createJsonFile('[]')

    await expect(
      parseJsonFile(file),
    ).rejects.toThrow('no records')
  })
})
