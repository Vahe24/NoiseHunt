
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

export interface JsonParserOptions {
  mode?: 'json' | 'ndjson' | 'auto'

  recordPath?: string[]
}

const RESERVED_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
])

const KNOWN_RECORD_PATHS: string[][] = [
  ['alerts'],
  ['events'],
  ['records'],
  ['results'],
  ['data'],
  ['items'],
  ['hits', 'hits'],
  ['data', 'alerts'],
  ['data', 'events'],
  ['data', 'records'],
  ['data', 'results'],
]

// Check whether a value is a JSON object

function isRecord(
  value: unknown,
): value is RawRecord {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  )
}

// Safely access nested properties

function getValueAtPath(
  value: unknown,
  path: readonly string[],
): unknown {
  let current = value

  for (const key of path) {
    if (
      !isRecord(current) ||
      !Object.prototype.hasOwnProperty.call(
        current,
        key,
      )
    ) {
      return undefined
    }

    current = current[key]
  }

  return current
}

// JSON Pointer escaping

function escapePointerSegment(
  value: string,
): string {
  return value
    .replace(/~/g, '~0')
    .replace(/\//g, '~1')
}

export function getJsonFieldValue(
  record: RawRecord,
  pointer: string,
): unknown {
  if (!pointer.startsWith('/')) {
    return undefined
  }

  const path = pointer
    .slice(1)
    .split('/')
    .map((segment) =>
      segment
        .replace(/~1/g, '/')
        .replace(/~0/g, '~'),
    )

  return getValueAtPath(record, path)
}

// Validate nested JSON structure

function validateStructure(
  value: unknown,
  depth = 0,
): void {
  if (
    depth > IMPORT_LIMITS.maxJsonDepth
  ) {
    throw new Error(
      'Maximum JSON nesting depth exceeded.',
    )
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      validateStructure(
        item,
        depth + 1,
      )
    }

    return
  }

  if (!isRecord(value)) {
    return
  }

  for (
    const [key, child]
    of Object.entries(value)
  ) {
    if (
      RESERVED_KEYS.has(
        key.toLowerCase(),
      )
    ) {
      throw new Error(
        `Unsupported JSON property: ${key}`,
      )
    }

    validateStructure(
      child,
      depth + 1,
    )
  }
}

// Discover fields without modifying raw data

function collectFieldPaths(
  record: RawRecord,

  parentPath = '',

  fields: Set<string> =
    new Set<string>(),
): Set<string> {
  for (
    const [key, value]
    of Object.entries(record)
  ) {
    const path =
      `${parentPath}/${escapePointerSegment(key)}`

    if (
      isRecord(value) &&
      Object.keys(value).length > 0
    ) {
      collectFieldPaths(
        value,
        path,
        fields,
      )
    } else {
      fields.add(path)

      if (
        fields.size >
        IMPORT_LIMITS.maxColumns
      ) {
        throw new Error(
          'Maximum JSON field count exceeded.',
        )
      }
    }
  }

  return fields
}

// Extract records from different JSON formats

function extractRecords(
  root: unknown,

  recordPath?: string[],
): unknown[] {
  // Explicit record path

  if (recordPath !== undefined) {
    const records = getValueAtPath(
      root,
      recordPath,
    )

    if (!Array.isArray(records)) {
      throw new Error(
        'Selected JSON record path does not contain an array.',
      )
    }

    return records
  }

  // Standard JSON array

  if (Array.isArray(root)) {
    return root
  }

  if (!isRecord(root)) {
    throw new Error(
      'JSON must contain an object or an array.',
    )
  }

  // Known wrapper structures

  const candidates: unknown[][] = []

  for (const path of KNOWN_RECORD_PATHS) {
    const value = getValueAtPath(
      root,
      path,
    )

    if (Array.isArray(value)) {
      candidates.push(value)
    }
  }

  if (candidates.length > 1) {
    throw new Error(
      'Multiple JSON record arrays found. Select a record path.',
    )
  }

  if (candidates.length === 1) {
    return candidates[0]!
  }

  // Single JSON alert

  return [root]
}

// Main JSON parser

export async function parseJsonFile(
  file: File,

  options: JsonParserOptions = {},
): Promise<ParsedImportData> {
  const format = validateImportFile(file)

  if (format !== 'json') {
    throw new Error(
      'The selected file is not a JSON file.',
    )
  }

  // Decode UTF-8

  const buffer = await file.arrayBuffer()

  let text: string

  try {
    text = new TextDecoder(
      'utf-8',
      { fatal: true },
    ).decode(buffer)
  } catch {
    throw new Error(
      'Invalid file encoding. Export the JSON file as UTF-8.',
    )
  }

  if (!text.trim()) {
    throw new Error(
      'The JSON file is empty.',
    )
  }

  // Detect parsing mode

  const fileName =
    file.name.toLowerCase()

  const isNdjson =
    options.mode === 'ndjson' ||
    (
      (
        options.mode === undefined ||
        options.mode === 'auto'
      ) &&
      (
        fileName.endsWith('.ndjson') ||
        fileName.endsWith('.jsonl')
      )
    )

  if (
    isNdjson &&
    options.recordPath !== undefined
  ) {
    throw new Error(
      'Record paths are not supported in NDJSON mode.',
    )
  }

  const headers = new Set<string>()

  const rows: ParsedRow[] = []

  const issues: ImportIssue[] = []

  let totalRows = 0

  let rejectedRows = 0

  let totalIssues = 0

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

  function countRecord(): void {
    totalRows++

    if (
      totalRows >
      IMPORT_LIMITS.maxRows
    ) {
      throw new Error(
        `JSON exceeds the maximum of ${
          IMPORT_LIMITS.maxRows
        } records.`,
      )
    }
  }

  function processRecord(
    value: unknown,

    rowNumber: number,
  ): void {
    if (
      !isRecord(value) ||
      Object.keys(value).length === 0
    ) {
      rejectedRows++

      addIssue({
        code: 'INVALID_ROW',

        severity: 'error',

        rowNumber,

        message:
          'JSON record must be a non-empty object.',
      })

      return
    }

    // Validate security and nesting

    try {
      validateStructure(value)
    } catch (error) {
      rejectedRows++

      addIssue({
        code: 'INVALID_ROW',

        severity: 'error',

        rowNumber,

        message:
          error instanceof Error
            ? error.message
            : 'Invalid JSON structure.',
      })

      return
    }

    // Discover available fields

    const fields =
      collectFieldPaths(value)

    for (const field of fields) {
      headers.add(field)

      if (
        headers.size >
        IMPORT_LIMITS.maxColumns
      ) {
        throw new Error(
          `JSON exceeds the maximum of ${
            IMPORT_LIMITS.maxColumns
          } unique fields.`,
        )
      }
    }

    // Preserve original JSON record

    rows.push({
      rowNumber,

      data: value,
    })
  }

  if (isNdjson) {
    // NDJSON / JSON Lines

    const lines = text.split(/\r?\n/)

    for (
      let index = 0;
      index < lines.length;
      index++
    ) {
      const line = lines[index]!

      if (!line.trim()) {
        continue
      }

      countRecord()

      const rowNumber = index + 1

      let value: unknown

      try {
        value = JSON.parse(line)
      } catch {
        rejectedRows++

        addIssue({
          code: 'PARSE_ERROR',

          severity: 'error',

          rowNumber,

          message:
            'Invalid JSON record in NDJSON file.',
        })

        continue
      }

      processRecord(
        value,
        rowNumber,
      )
    }
  } else {
    // Standard JSON

    let root: unknown

    try {
      root = JSON.parse(text)
    } catch {
      throw new Error(
        'Invalid JSON syntax.',
      )
    }

    const records = extractRecords(
      root,
      options.recordPath,
    )

    if (
      records.length >
      IMPORT_LIMITS.maxRows
    ) {
      throw new Error(
        `JSON exceeds the maximum of ${
          IMPORT_LIMITS.maxRows
        } records.`,
      )
    }

    for (
      let index = 0;
      index < records.length;
      index++
    ) {
      countRecord()

      processRecord(
        records[index],
        index + 1,
      )
    }
  }

  if (totalRows === 0) {
    throw new Error(
      'The JSON file contains no records.',
    )
  }

  return {
    format: 'json',

    fileName: file.name,

    fileSize: file.size,

    headers: [...headers],

    rows,

    totalRows,

    rejectedRows,

    issues,

    totalIssues,
  }
}
