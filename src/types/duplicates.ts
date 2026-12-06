
import type { Severity } from './alert'

export type DuplicateGroupingField =
  | 'ruleId'
  | 'ruleName'
  | 'source'
  | 'sourceIp'
  | 'destinationIp'
  | 'sourcePort'
  | 'destinationPort'
  | 'username'
  | 'hostname'
  | 'severity'
  | 'protocol'
  | 'action'
  | 'category'
  | 'eventId'

export interface DuplicateDetectionConfig {
  groupingFields: DuplicateGroupingField[]

  windowSeconds: number

  minimumGroupSize: number

  protectedSeverities: Severity[]
}

export interface DuplicateGroup {
  id: string

  fingerprint: string

  ruleId: string
  ruleName: string
  source: string

  severity: Severity

  groupingValues: Record<string, string>

  firstSeen: string
  lastSeen: string

  durationSeconds: number

  totalAlerts: number
  duplicateCandidates: number

  representativeAlertId: string

  alertIds: string[]

  isProtected: boolean

  potentialReduction: number
}

export interface DuplicateDetectionResult {
  totalAlerts: number

  totalGroups: number

  groupedAlerts: number

  duplicateCandidates: number

  protectedAlerts: number

  skippedAlerts: number

  reducibleAlerts: number

  remainingAlerts: number

  potentialReduction: number

  groups: DuplicateGroup[]
}

export const defaultDuplicateConfig:
  DuplicateDetectionConfig = {

    groupingFields: [
      'ruleId',
      'source',
      'sourceIp',
      'destinationIp',
      'username',
      'severity',
    ],

    windowSeconds: 300,

    minimumGroupSize: 2,

    protectedSeverities: [
      'Critical',
      'High',
      'Unknown',
    ],
  }
