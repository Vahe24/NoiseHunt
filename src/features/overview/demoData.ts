
export type Severity =
  | 'Critical'
  | 'High'
  | 'Medium'
  | 'Low'
  | 'Info'

export interface RuleSummary {
  id: string
  name: string
  source: string
  severity: Severity
  alerts: number
  duplicates: number
}

export const demoMetrics = {
  totalAlerts: 24850,
  activeRules: 142,
  duplicateCandidates: 8420,
  alertStorms: 18,
  potentialReduction: 33.9,
}

export const demoAlertVolume = [
  { date: 'Mon', alerts: 2850 },
  { date: 'Tue', alerts: 3420 },
  { date: 'Wed', alerts: 2980 },
  { date: 'Thu', alerts: 5240 },
  { date: 'Fri', alerts: 4160 },
  { date: 'Sat', alerts: 2840 },
  { date: 'Sun', alerts: 3360 },
]

export const demoSeverity = [
  { name: 'Critical', value: 1988, color: '#ef4444' },
  { name: 'High', value: 4225, color: '#f97316' },
  { name: 'Medium', value: 8698, color: '#eab308' },
  { name: 'Low', value: 6958, color: '#3b82f6' },
  { name: 'Info', value: 2981, color: '#6b7280' },
]

export const demoTopRules: RuleSummary[] = [
  {
    id: 'NH-001',
    name: 'Failed Authentication',
    source: 'Windows Security',
    severity: 'Medium',
    alerts: 5240,
    duplicates: 2140,
  },
  {
    id: 'NH-002',
    name: 'Firewall Denied Traffic',
    source: 'Check Point',
    severity: 'Low',
    alerts: 4180,
    duplicates: 1890,
  },
  {
    id: 'NH-003',
    name: 'SSH Brute Force Attempt',
    source: 'Linux Auth',
    severity: 'Medium',
    alerts: 2860,
    duplicates: 1240,
  },
  {
    id: 'NH-004',
    name: 'Repeated DNS Queries',
    source: 'DNS Server',
    severity: 'Low',
    alerts: 2140,
    duplicates: 980,
  },
  {
    id: 'NH-005',
    name: 'Suspicious PowerShell',
    source: 'Windows Sysmon',
    severity: 'High',
    alerts: 1320,
    duplicates: 180,
  },
  {
    id: 'NH-006',
    name: 'IPS Signature Match',
    source: 'Palo Alto',
    severity: 'High',
    alerts: 980,
    duplicates: 120,
  },
  {
    id: 'NH-007',
    name: 'Malware Detection',
    source: 'Trellix ENS',
    severity: 'Critical',
    alerts: 248,
    duplicates: 12,
  },
]
