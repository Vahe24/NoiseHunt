
import Papa from 'papaparse'

import type {
  ParsedImportData,
  ParsedRow,
  RawRecord,
  ImportIssue,
} from '../../types/import'

import {
  IMPORT_LIMITS,
  validateImportFile,
} from '../import/importConfig'

export type CsvDelimiter =
  | ','
  | ';'
  | '\t'
  | '|'

export interface CsvParserOptions {
  delimiter?: CsvDelimiter
}

const RESERVED_HEADERS = new Set([
  '__proto__',
  'constructor',
  'prototype',
])

export async function parseCsvFile(
  file: File,
  options: CsvParserOptions = {},
): Promise<ParsedImportData> {
  const format = validateImportFile(file)

  if (format !== 'csv') {
    throw new Error(
      'The selected file is not a CSV file.',
    )
  }

  // Read and decode the file locally

  const buffer = await file.arrayBuffer()

  let text: string

  try {
    text = new TextDecoder(
      'utf-8',
      { fatal: true },
    ).decode(buffer)
  } catch {
    throw new Error(
      'Invalid file encoding. Export the CSV file as UTF-8.',
    )
  }

  if (!text.trim()) {
    throw new Error(
      'The CSV file is empty.',
    )
  }

  // Parser state

  let headers: string[] = []

  let headerProcessed = false

  let totalRows = 0
  let rejectedRows = 0
  let totalIssues = 0

  let fatalError: Error | null = null

  const rows: ParsedRow[] = []

  const issues: ImportIssue[] = []

  // Store diagnostics within the configured limit

  function addIssue(
    issue: ImportIssue,
  ): void {
    totalIssues++

    if (
      issues.length <
      IMPORT_LIMITS.maxStoredIssues
    ) {
      issues.push(issue)
    }
  }

  // Parse records

  Papa.parse<string[]>(text, {
    header: false,

    delimiter:
      options.delimiter ?? '',

    delimitersToGuess: [
      ',',
      ';',
      '\t',
      '|',
    ],

    dynamicTyping: false,

    skipEmptyLines: true,

    worker: false,

    fastMode: false,

    step(result, parser) {
      // Stop on malformed CSV syntax

      if (result.errors.length > 0) {
        const error = result.errors[0]!

        fatalError = new Error(
          `CSV parse error: ${error.message}`,
        )

        parser.abort()
        return
      }

      const values = result.data

      // Process the header record

      if (!headerProcessed) {
        headers = values.map(
          (value) => value.trim(),
        )

        if (
          headers.length >
          IMPORT_LIMITS.maxColumns
        ) {
          fatalError = new Error(
            `CSV exceeds the maximum of ${
              IMPORT_LIMITS.maxColumns
            } columns.`,
          )

          parser.abort()
          return
        }

        const uniqueHeaders =
          new Set<string>()

        for (const header of headers) {
          const normalizedHeader =
            header.toLowerCase()

          if (!header) {
            fatalError = new Error(
              'CSV contains an empty column header.',
            )

            parser.abort()
            return
          }

          if (
            RESERVED_HEADERS.has(
              normalizedHeader,
            )
          ) {
            fatalError = new Error(
              `Unsupported column header: ${header}`,
            )

            parser.abort()
            return
          }

          if (
            uniqueHeaders.has(
              normalizedHeader,
            )
          ) {
            fatalError = new Error(
              `Duplicate CSV header: ${header}`,
            )

            parser.abort()
            return
          }

          uniqueHeaders.add(
            normalizedHeader,
          )
        }

        headerProcessed = true

        return
      }

      // Count data records

      totalRows++

      const rowNumber = totalRows + 1

      // Enforce the maximum row limit

      if (
        totalRows >
        IMPORT_LIMITS.maxRows
      ) {
        fatalError = new Error(
          `CSV exceeds the maximum of ${
            IMPORT_LIMITS.maxRows
          } records.`,
        )

        parser.abort()
        return
      }

      // Validate column count

      if (
        values.length !== headers.length
      ) {
        rejectedRows++

        addIssue({
          code: 'INVALID_ROW',

          severity: 'error',

          rowNumber,

          message:
            `Expected ${headers.length} columns, ` +
            `received ${values.length}.`,
        })

        return
      }

      // Reject completely empty records

      const isEmpty = values.every(
        (value) =>
          value.trim() === '',
      )

      if (isEmpty) {
        rejectedRows++

        addIssue({
          code: 'INVALID_ROW',

          severity: 'error',

          rowNumber,

          message:
            'The CSV record is empty.',
        })

        return
      }

      // Build a raw record without inherited properties

      const data: RawRecord =
        Object.create(null)

      for (
        let index = 0;
        index < headers.length;
        index++
      ) {
        const header = headers[index]!

        data[header] =
          values[index] ?? ''
      }

      rows.push({
        rowNumber,
        data,
      })
    },
  })

  // Validate the final parser state

  if (fatalError !== null) {
    throw fatalError
  }

  if (!headerProcessed) {
    throw new Error(
      'No CSV headers were found.',
    )
  }

  if (totalRows === 0) {
    throw new Error(
      'The CSV file contains headers but no data records.',
    )
  }

  return {
    format: 'csv',

    fileName: file.name,

    fileSize: file.size,

    headers,

    rows,

    totalRows,

    rejectedRows,

    issues,

    totalIssues,
  }
}
