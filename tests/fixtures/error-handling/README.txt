NoiseHunt — QA 10.12.2 / Error Handling
All records are synthetic. These intentionally invalid synthetic fixtures are versioned for manual QA.
Use Generic SIEM or Trellix, textual severity, timestamp auto/reject missing timezone. Review field mapping manually; ensure timestamp, rule ID/name, source, severity, source/destination IP, username map to matching columns; case 09 also map Source Port to Src Port. Use All Time and All Severities in Overview. Do not correct deliberately invalid data. Remove File between cases.

01-empty.csv: zero bytes; block import, show error.
02-unsupported.txt: unsupported extension; Browse may hide it; use drag and drop; block import.
03-malformed.json: broken JSON array; use JSON/auto mode, block import.
04-duplicate-header.csv: duplicate Severity header; block import; never silently overwrite.
05-missing-timestamp.csv: no timestamp column; Mapping must block preview/import. Do not invent a timestamp.
06-invalid-timestamps.csv: two invalid dates; Mapping must block preview/import.
07-partial-csv.csv: 5 records, 2 accepted, 3 rejected (invalid timestamp, missing timestamp, missing both rule ID and name). Require confirmation before import. Dashboard: 2 alerts, 1 rule, 1 candidate, 0 storms, 50% potential reduction.
08-partial-ndjson.ndjson: 3 nonempty lines; 2 accepted, 1 rejected (malformed JSON line). Same confirmation and metrics as 07.
09-optional-warnings.csv: 2 accepted, 0 rejected; one unknown severity, one invalid source port. Map Src Port, use text severity. Invalid port omitted, Unknown retained. Dashboard: 2 alerts, 1 rule, 0 candidates, 0 storms, 0% reduction (severity differs).

For every failure: no new dataset, no stale preview/import button from previous file, previous imported datasets remain available, no crash. After failure import a valid file to check recovery. Warnings and error text may differ; behavior matters. Never use real production logs for these tests.
