
export type Severity =
  | 'Critical'
  | 'High'
  | 'Medium'
  | 'Low'
  | 'Info'
  | 'Unknown'

export type AlertClassification =
  | 'true_positive'
  | 'false_positive'
  | 'benign_positive'
  | 'unknown'

export interface NormalizedAlert {
  // Alert identification
  id: string
  originalId?: string
  datasetId: string

  // Time
  timestamp: string

  // Detection rule
  ruleId: string
  ruleName: string
  severity: Severity
  originalSeverity?: string

  // Data source
  source: string
  vendor?: string
  product?: string

  // Network information
  sourceIp?: string
  destinationIp?: string
  sourcePort?: number
  destinationPort?: number
  protocol?: string

  // Identity and endpoint
  username?: string
  hostname?: string

  // Event information
  category?: string
  action?: string
  message?: string
  eventId?: string

  // MITRE ATT&CK
  mitreTactic?: string
  mitreTechnique?: string

  // Analyst classification
  classification: AlertClassification

  // Additional normalized fields
  customFields?: Record<string, unknown>

  // Original event
  raw: Record<string, unknown>
}
