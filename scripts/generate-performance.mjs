// Deterministic synthetic NoiseHunt fixtures. No external dependencies.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const output = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..', 'tests', 'performance', 'generated');
mkdirSync(output, { recursive: true });
const header = 'Last Time,Alert Name,Signature ID,Severity,Src IP,Dst IP,Username,Data Source';
const rules = [
  ['QA Malware Detection','Critical','QA Endpoint'],
  ['QA Web Attack','Critical','QA WAF'],
  ['QA Suspicious PowerShell','High','QA Windows'],
  ['QA Direct RDP','High','QA Firewall'],
  ['QA Unknown Severity','Unknown','QA Generic'],
  ['QA Failed Authentication','Medium','QA Windows'],
  ['QA SSH Failures','Medium','QA Linux'],
  ['QA Denied Traffic','Low','QA Firewall'],
  ['QA DNS Queries','Low','QA DNS'],
  ['QA Session Started','Info','QA PAM'],
];
const start = Date.parse('2026-12-01T00:00:00Z');
for (const size of [1000,10000,50000,100000,100001]) {
  const rows = [header];
  for (let i=0; i<size; i++) {
    const group = Math.floor(i/5);
    const rule = group%rules.length;
    const [name,severity,source] = rules[rule];
    const bucket = Math.floor(group/40);
    const within = (group%40)*7 + i%5;
    const timestamp = new Date(start + (bucket*300+within)*1000).toISOString();
    rows.push([timestamp,name,`QA-${rule+1}`,severity,`192.0.2.${rule+1}`,`198.51.100.${rule+1}`,`qa-group-${group}`,source].join(','));
  }
  const path = join(output,`qa-performance-${size}.csv`);
  writeFileSync(path, rows.join('\n')+'\n','utf8');
  console.log(`${path}: ${size} synthetic records`);
}
