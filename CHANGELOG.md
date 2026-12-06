# Changelog

Notable changes to NoiseHunt are documented here. Versions use a major.minor.patch format.

## [Unreleased]

### Added — v0.0.1 Early Preview candidate

- Dashboard with alert volume, severity distribution, rule statistics and dataset selection.
- CSV, JSON, NDJSON and JSONL import, profile suggestions, manual field mapping, normalization and data-quality preview.
- Trellix ESM, Splunk ES, Wazuh 4.x, Microsoft Sentinel and generic import profiles.
- Duplicate detection, protected severity policies and alert storm detection.
- Rule drilldown, group explanations, raw and normalized event inspection, and imported rule metadata.
- Synthetic manual QA fixtures, automated unit tests and performance dataset generator.
- Multi-stage Docker deployment with an unprivileged NGINX runtime, loopback binding and health endpoint.
- Public documentation and contribution guidance.

### Known limitations

- In-memory datasets; no persistent database.
- 100,000-record and 50 MiB file limits; possible slowdown at high alert volumes.
- Profile-shaped synthetic validation rather than comprehensive real-export compatibility testing.
- No automatic SIEM changes, production suppression, full rule management or reporting.
- No independent security audit.

The release heading will be updated when v0.0.1 is tagged and published.
