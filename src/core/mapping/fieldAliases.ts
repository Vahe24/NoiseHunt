
import type {
  MappableAlertField,
} from '../../types/import'

export const FIELD_ALIASES: Record<
  MappableAlertField,
  readonly string[]
> = {
  originalId: [
    'originalId',
    'alertId',
    'alert_id',
    'alertUuid',
    'systemAlertId',
    'incidentAlertId',
  ],

  timestamp: [
    'timestamp',
    '_time',
    '@timestamp',
    'event_time',
    'eventTimestamp',
    'TimeGenerated',
    'Last Time',
    'LastTime',
    'DetectionTime',
    'OccurredAt',
    'event.created',
  ],

  ruleId: [
    'ruleId',
    'rule_id',
    'rule.id',
    'signatureId',
    'signature_id',
    'detectionRuleId',
    'analyticsRuleId',
  ],

  ruleName: [
    'ruleName',
    'rule_name',
    'rule.description',
    'rule.name',
    'Alert Name',
    'AlertName',
    'Detection Name',
    'detectionRuleName',
    'signatureName',
    'signature',
    'search_name',
  ],

  severity: [
    'severity',
    'AlertSeverity',
    'eventSeverity',
    'rule.level',
    'rule.severity',
    'urgency',
    'priority',
  ],

  source: [
    'source',
    'eventSource',
    'logSource',
    'Data Source',
    'DataSource',
    'sourceType',
    'sourcetype',
    'log_source',
  ],

  vendor: [
    'vendor',
    'deviceVendor',
    'productVendor',
    'event.vendor',
  ],

  product: [
    'product',
    'deviceProduct',
    'productName',
    'event.product',
  ],

  sourceIp: [
    'sourceIp',
    'src_ip',
    'srcip',
    'Src IP',
    'Source Address',
    'source.address',
    'source.ip',
    'src_addr',
    'data.srcip',
    'data.src_ip',
    'client.ip',
    'clientIp',
  ],

  destinationIp: [
    'destinationIp',
    'dest_ip',
    'dst_ip',
    'dstip',
    'Dst IP',
    'Destination Address',
    'destination.address',
    'destination.ip',
    'dst_addr',
    'data.dstip',
    'data.dst_ip',
    'server.ip',
  ],

  sourcePort: [
    'sourcePort',
    'src_port',
    'srcport',
    'source.port',
    'data.srcport',
    'client.port',
  ],

  destinationPort: [
    'destinationPort',
    'dest_port',
    'dst_port',
    'dstport',
    'destination.port',
    'data.dstport',
    'server.port',
  ],

  protocol: [
    'protocol',
    'network.protocol',
    'network.transport',
    'transportProtocol',
    'data.protocol',
  ],

  username: [
    'username',
    'user_name',
    'User',
    'user.name',
    'Account',
    'AccountName',
    'TargetUserName',
    'data.dstuser',
    'data.srcuser',
    'data.win.eventdata.targetUserName',
  ],

  hostname: [
    'hostname',
    'host_name',
    'host.name',
    'computer',
    'ComputerName',
    'agent.name',
    'deviceName',
    'data.win.system.computer',
  ],

  category: [
    'category',
    'eventCategory',
    'event.category',
    'alertCategory',
    'threatCategory',
  ],

  action: [
    'action',
    'event.action',
    'deviceAction',
    'data.action',
  ],

  message: [
    'message',
    'eventMessage',
    'alertMessage',
    'full_log',
    'fullLog',
    'event.original',
    '_raw',
  ],

  eventId: [
    'eventId',
    'event_id',
    'event.code',
    'EventCode',
    'data.win.system.eventID',
  ],

  mitreTactic: [
    'mitreTactic',
    'mitre_tactic',
    'threat.tactic.name',
    'rule.mitre.tactic',
    'tactics',
  ],

  mitreTechnique: [
    'mitreTechnique',
    'mitre_technique',
    'threat.technique.id',
    'rule.mitre.id',
    'techniques',
  ],

  classification: [
    'classification',
    'alertClassification',
    'verdict',
    'analystVerdict',
    'analystClassification',
  ],
}

export const MAPPABLE_FIELDS = Object.keys(
  FIELD_ALIASES,
) as MappableAlertField[]
