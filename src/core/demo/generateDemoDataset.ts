
import type {
  NormalizedAlert,
  Severity,
} from '../../types/alert'

import type { Dataset } from '../../types/dataset'

interface DemoRule {
  id: string
  name: string
  source: string
  vendor: string
  product: string
  severity: Severity
  category: string
  action: string
  protocol: string
  destinationPort: number
  weight: number
}

const demoRules: DemoRule[] = [
  {
    id: 'NH-001',
    name: 'Failed Authentication',
    source: 'Windows Security',
    vendor: 'Microsoft',
    product: 'Windows Server',
    severity: 'Medium',
    category: 'Authentication',
    action: 'failed',
    protocol: 'TCP',
    destinationPort: 445,
    weight: 25,
  },
  {
    id: 'NH-002',
    name: 'Firewall Denied Traffic',
    source: 'Check Point',
    vendor: 'Check Point',
    product: 'Security Gateway',
    severity: 'Low',
    category: 'Network Security',
    action: 'blocked',
    protocol: 'TCP',
    destinationPort: 443,
    weight: 22,
  },
  {
    id: 'NH-003',
    name: 'SSH Brute Force Attempt',
    source: 'Linux Auth',
    vendor: 'Linux',
    product: 'OpenSSH',
    severity: 'Medium',
    category: 'Authentication',
    action: 'failed',
    protocol: 'TCP',
    destinationPort: 22,
    weight: 14,
  },
  {
    id: 'NH-004',
    name: 'Repeated DNS Queries',
    source: 'DNS Server',
    vendor: 'Generic',
    product: 'DNS',
    severity: 'Low',
    category: 'DNS',
    action: 'allowed',
    protocol: 'UDP',
    destinationPort: 53,
    weight: 10,
  },
  {
    id: 'NH-005',
    name: 'Suspicious PowerShell',
    source: 'Windows Sysmon',
    vendor: 'Microsoft',
    product: 'Sysmon',
    severity: 'High',
    category: 'Execution',
    action: 'detected',
    protocol: 'TCP',
    destinationPort: 443,
    weight: 6,
  },
  {
    id: 'NH-006',
    name: 'IPS Signature Match',
    source: 'Palo Alto',
    vendor: 'Palo Alto Networks',
    product: 'NGFW',
    severity: 'High',
    category: 'Intrusion Prevention',
    action: 'blocked',
    protocol: 'TCP',
    destinationPort: 443,
    weight: 5,
  },
  {
    id: 'NH-007',
    name: 'Malware Detection',
    source: 'Trellix ENS',
    vendor: 'Trellix',
    product: 'Endpoint Security',
    severity: 'Critical',
    category: 'Malware',
    action: 'quarantined',
    protocol: 'TCP',
    destinationPort: 443,
    weight: 2,
  },
  {
    id: 'NH-008',
    name: 'Direct RDP Access',
    source: 'Juniper SRX',
    vendor: 'Juniper',
    product: 'SRX',
    severity: 'High',
    category: 'Access Control',
    action: 'blocked',
    protocol: 'TCP',
    destinationPort: 3389,
    weight: 4,
  },
  {
    id: 'NH-009',
    name: 'PAM Session Started',
    source: 'Senhasegura',
    vendor: 'Senhasegura',
    product: 'PAM',
    severity: 'Info',
    category: 'Privileged Access',
    action: 'allowed',
    protocol: 'TCP',
    destinationPort: 3389,
    weight: 5,
  },
  {
    id: 'NH-010',
    name: 'Sensitive Data Transfer',
    source: 'Trellix DLP',
    vendor: 'Trellix',
    product: 'DLP',
    severity: 'High',
    category: 'Data Protection',
    action: 'detected',
    protocol: 'TCP',
    destinationPort: 443,
    weight: 2,
  },
  {
    id: 'NH-011',
    name: 'Web Application Attack',
    source: 'Citrix WAF',
    vendor: 'Citrix',
    product: 'ADC WAF',
    severity: 'Critical',
    category: 'Web Security',
    action: 'blocked',
    protocol: 'TCP',
    destinationPort: 443,
    weight: 2,
  },
  {
    id: 'NH-012',
    name: 'Suspicious Email',
    source: 'FortiMail',
    vendor: 'Fortinet',
    product: 'FortiMail',
    severity: 'Medium',
    category: 'Email Security',
    action: 'quarantined',
    protocol: 'TCP',
    destinationPort: 25,
    weight: 3,
  },
]

const usernames = [
  'demo.admin',
  'demo.operator',
  'demo.user01',
  'demo.user02',
  'demo.service',
  'demo.analyst',
  'demo.backup',
  'demo.support',
]

const hostnames = [
  'DEMO-DC01',
  'DEMO-DC02',
  'DEMO-WEB01',
  'DEMO-DB01',
  'DEMO-LINUX01',
  'DEMO-APP01',
  'DEMO-FW01',
  'DEMO-WS01',
]

const sourceIps = [
  '192.0.2.10',
  '192.0.2.25',
  '192.0.2.50',
  '198.51.100.12',
  '198.51.100.45',
  '203.0.113.20',
  '203.0.113.80',
]

const destinationIps = [
  '10.250.0.10',
  '10.250.0.20',
  '10.250.0.30',
  '10.250.0.40',
  '10.250.0.50',
]

const DAY_MS = 24 * 60 * 60 * 1000

// Seeded random generator for reproducible test data
function createRandom(seed: number) {
  let state = seed >>> 0

  return function random(): number {
    state =
      (Math.imul(1664525, state) + 1013904223) >>> 0

    return state / 4294967296
  }
}

function pickRandom<T>(
  items: readonly T[],
  random: () => number,
): T {
  return items[Math.floor(random() * items.length)]!
}

function pickWeightedRule(
  random: () => number,
): DemoRule {
  const totalWeight = demoRules.reduce(
    (sum, rule) => sum + rule.weight,
    0,
  )

  let value = random() * totalWeight

  for (const rule of demoRules) {
    value -= rule.weight

    if (value < 0) {
      return rule
    }
  }

  return demoRules[0]!
}

export function generateDemoDataset(
  count = 24850,
  seed = 42,
  referenceTime = Date.now(),
): Dataset {
  if (
    !Number.isSafeInteger(count) ||
    count < 0 ||
    count > 100000
  ) {
    throw new Error(
      'Demo alert count must be between 0 and 100000.',
    )
  }

  if (!Number.isFinite(referenceTime)) {
    throw new Error('Invalid reference time.')
  }

  const random = createRandom(seed)

  const datasetId = `demo-${seed}-${referenceTime}`
  const now = new Date(referenceTime).toISOString()

  const alerts: NormalizedAlert[] = []

  for (let i = 0; i < count; i++) {
    const rule = pickWeightedRule(random)

    const timestamp = new Date(
      referenceTime -
        Math.floor(random() * 7 * DAY_MS),
    ).toISOString()

    const sourceIp = pickRandom(sourceIps, random)

    const destinationIp = pickRandom(
      destinationIps,
      random,
    )

    const username = pickRandom(usernames, random)
    const hostname = pickRandom(hostnames, random)

    const sourcePort =
      49152 + Math.floor(random() * 16384)

    const message = `${rule.name} detected on ${hostname}`

    const alert: NormalizedAlert = {
      id: `${datasetId}-${i + 1}`,
      datasetId,

      timestamp,

      ruleId: rule.id,
      ruleName: rule.name,
      severity: rule.severity,
      originalSeverity: rule.severity,

      source: rule.source,
      vendor: rule.vendor,
      product: rule.product,

      sourceIp,
      destinationIp,
      sourcePort,
      destinationPort: rule.destinationPort,
      protocol: rule.protocol,

      username,
      hostname,

      category: rule.category,
      action: rule.action,
      message,

      classification: 'unknown',

      customFields: {
        environment: 'demo',
        synthetic: true,
      },

      raw: {
        timestamp,
        rule_id: rule.id,
        rule_name: rule.name,
        severity: rule.severity,
        source: rule.source,
        src_ip: sourceIp,
        dst_ip: destinationIp,
        src_port: sourcePort,
        dst_port: rule.destinationPort,
        protocol: rule.protocol,
        user: username,
        hostname,
        action: rule.action,
        message,
        synthetic: true,
      },
    }

    alerts.push(alert)
  }

  alerts.sort((a, b) =>
    a.timestamp.localeCompare(b.timestamp),
  )

  return {
    metadata: {
      id: datasetId,
      name: 'Demo Dataset',
      description:
        'Synthetic multi-source SIEM alerts for NoiseHunt testing.',

      format: 'demo',
      provider: 'generic',

      createdAt: now,
      updatedAt: now,

      startTime: alerts[0]?.timestamp ?? null,

      endTime:
        alerts[alerts.length - 1]?.timestamp ?? null,

      totalAlerts: alerts.length,
      rejectedRows: 0,

      isDemo: true,

      tags: [
        'synthetic',
        'soc',
        'multi-source',
      ],
    },

    alerts,
  }
}
