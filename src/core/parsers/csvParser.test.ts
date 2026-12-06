
import {
  describe,
  it,
  expect,
} from 'vitest'

import {
  parseCsvFile,
} from './csvParser'

function createCsvFile(
  content: string,
): File {
  return new File(
    [content],
    'test-alerts.csv',
    {
      type: 'text/csv',
    },
  )
}

describe('CSV Parser', () => {
  it('parses valid CSV records', async () => {
    const file = createCsvFile(
      'Rule Name,Severity\n' +
      'Failed Authentication,Medium\n' +
      'Malware Detection,Critical',
    )

    const result =
      await parseCsvFile(file)

    expect(result.totalRows).toBe(2)

    expect(result.rows).toHaveLength(2)

    expect(result.rejectedRows).toBe(0)

    expect(result.headers).toEqual([
      'Rule Name',
      'Severity',
    ])
  })

  it('detects semicolon delimiters', async () => {
    const file = createCsvFile(
      'Rule;Severity\n' +
      'Malware Detection;Critical',
    )

    const result =
      await parseCsvFile(file)

    expect(result.rows[0]?.data.Rule)
      .toBe('Malware Detection')
  })

  it('preserves numeric IDs as strings', async () => {
    const file = createCsvFile(
      'Rule ID,Severity\n' +
      '000123,High',
    )

    const result =
      await parseCsvFile(file)

    expect(
      result.rows[0]?.data['Rule ID'],
    ).toBe('000123')
  })

  it('rejects records with missing columns', async () => {
    const file = createCsvFile(
      'Rule,Severity\n' +
      'Malware,Critical\n' +
      'Invalid Record',
    )

    const result =
      await parseCsvFile(file, {
        delimiter: ',',
      })

    expect(result.totalRows).toBe(2)

    expect(result.rows).toHaveLength(1)

    expect(result.rejectedRows).toBe(1)

    expect(result.totalIssues).toBe(1)
  })

  it('rejects duplicate headers', async () => {
    const file = createCsvFile(
      'Rule,Rule\n' +
      'Test,Test',
    )

    await expect(
      parseCsvFile(file),
    ).rejects.toThrow(
      'Duplicate CSV header',
    )
  })

  it('supports quoted and multiline values', async () => {
    const file = createCsvFile(
      'Rule,Message\n' +
      'Malware,"Detected, quarantined\n' +
      'Investigation required"',
    )

    const result =
      await parseCsvFile(file)

    expect(result.rows).toHaveLength(1)

    expect(
      result.rows[0]?.data.Message,
    ).toBe(
      'Detected, quarantined\n' +
      'Investigation required',
    )
  })

  it('supports Unicode and UTF-8 BOM', async () => {
    const file = createCsvFile(
      '\uFEFFRule,Severity\n' +
      'Ошибка аутентификации,High',
    )

    const result =
      await parseCsvFile(file)

    expect(result.headers[0]).toBe('Rule')

    expect(result.rows[0]?.data.Rule)
      .toBe('Ошибка аутентификации')
  })

  it('rejects malformed CSV quotes', async () => {
    const file = createCsvFile(
      'Rule,Severity\n' +
      '"Malware,Critical',
    )

    await expect(
      parseCsvFile(file, {
        delimiter: ',',
      }),
    ).rejects.toThrow('CSV parse error')
  })

  it('rejects empty files', async () => {
    const file = createCsvFile('')

    await expect(
      parseCsvFile(file),
    ).rejects.toThrow('empty')
  })
})
