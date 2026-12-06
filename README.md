<div align="center">

# NoiseHunt

**Cut the noise. Keep the signal.**

Open-source, self-hosted SIEM alert optimization and detection analytics platform.

[![Version](https://img.shields.io/badge/version-0.0.1--preview-8957E5?style=flat-square)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-AGPL--3.0-2ea44f?style=flat-square)](LICENSE)
![React](https://img.shields.io/badge/React-19-087ea4?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED?style=flat-square&logo=docker&logoColor=white)
![Privacy](https://img.shields.io/badge/processing-local--first-8957E5?style=flat-square)

[Quick Start](#installation--quick-start) · [Features](#key-features) · [Screenshots](#screenshots) · [Roadmap](ROADMAP.md) · [Feedback](#community--feedback)

<img src="docs/screenshots/hero.png" alt="NoiseHunt v0.0.1 Early Preview promotional illustration based on the synthetic demo dashboard" width="100%" />

<sub>Promotional illustration based on the synthetic demo; actual application screenshots below.</sub>

</div>

---

## Overview

NoiseHunt helps SOC analysts, SIEM engineers and detection engineers explore exported alerts, identify repetitive detections and investigate potential alert noise without modifying the original SIEM.

Built for local evaluation, the platform combines multi-SIEM data import, normalization, alert analytics, duplicate grouping, alert storm detection and interactive investigation in one browser-based workspace. No external AI service, paid API or live SIEM connection is required.

> **Early Preview — v0.0.1 release target:** This is an early-stage project intended for evaluation and community feedback, not a production security control. Duplicate candidates are not confirmed false positives, and reduction estimates are simulations, not actual alert suppression.

## Screenshots

All screenshots below are from the application using synthetic demo or QA datasets.

### Analytics Dashboard

![NoiseHunt dashboard showing alert volume, severity distribution, duplicate candidates and top rules](docs/screenshots/dashboard.png)

<table>
  <tr>
    <th width="50%">Multi-SIEM Data Import</th>
    <th width="50%">Data Quality &amp; Normalization</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/data-import.png" alt="File upload and parser statistics" width="100%" /></td>
    <td><img src="docs/screenshots/data-quality.png" alt="Field coverage and normalized alert preview" width="100%" /></td>
  </tr>
</table>

### Alert Investigation

![Side-by-side raw record and normalized alert inspection](docs/screenshots/investigation.png)

---

## Key Features

| Feature | Description |
| --- | --- |
| **Interactive Dashboard** | Explore alert volume, severity distribution, top rules and potential reduction. |
| **Multi-SIEM Import** | Import CSV, JSON, NDJSON and JSONL exports using built-in profiles or manual mapping. |
| **Field Mapping & Normalization** | Review automatic field suggestions, adjust mappings and normalize alert records. |
| **Data Quality** | Inspect field coverage, mapping warnings and rejected records before import. |
| **Duplicate Detection** | Identify groups of similar alerts within a configured time window. |
| **Alert Storm Detection** | Identify alert bursts and explore unusually high alert volume. |
| **Protected Alerts** | Keep Critical, High and Unknown severity groups excluded from simulated reduction by default. |
| **Alert Investigation** | Drill down into rules, duplicate groups and individual raw and normalized records. |
| **Detection Explanations** | Review the fields and observed time ranges used to group alerts. |
| **Original Rule Metadata** | Inspect imported rule descriptions, detection logic, thresholds, time windows and MITRE fields when provided. |
| **Dataset Management** | Switch between imported datasets and the built-in synthetic demo during a browser session. |
| **Local-first Processing** | Analyze data in the browser, with dark and light themes and no external analysis service. |

## Supported SIEM Import Profiles

| Profile | Validation status |
| --- | --- |
| Trellix ESM | Tested with synthetic profile-shaped fixtures |
| Splunk ES | Tested with synthetic profile-shaped fixtures |
| Wazuh 4.x | Tested with synthetic profile-shaped fixtures |
| Microsoft Sentinel | Tested with synthetic profile-shaped fixtures |
| Generic | Automatic suggestions and manual mapping |

These profiles assist with exported field mapping. They are **not live SIEM integrations** or guarantees of compatibility with every native export. Review field mapping and timestamps before importing. Wazuh numeric severity mapping requires explicit confirmation; unsupported numeric severities remain Unknown. Splunk urgency is not automatically treated as severity.

---

## Installation & Quick Start

### Docker (recommended)

**Requirements:** Git, Docker Engine or Docker Desktop, and Docker Compose v2.

```bash
git clone https://github.com/Vahe24/NoiseHunt.git
cd NoiseHunt
docker compose up -d --build
```

Open **<http://localhost:8080>** in your browser.

Select the built-in demo or import one of the synthetic fixtures from `tests/fixtures/`. Docker deployment does not require Node.js on the host. Internet access is normally required to download base images and build dependencies; alert processing runs in the browser.

The default deployment publishes on loopback only (`127.0.0.1:8080`) and uses a multi-stage build with an unprivileged NGINX runtime.

| Command | Purpose |
| --- | --- |
| `docker compose ps` | Check container status |
| `docker compose logs noisehunt` | Inspect container logs |
| `docker compose up -d --build` | Rebuild and start |
| `docker compose down` | Stop the application |

Health endpoint: <http://localhost:8080/healthz> (expected response: `ok`).

See [deployment documentation](docs/deployment.md) for verification and troubleshooting.

### Local Development

**Requirements:** Node.js 24 and npm.

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite.

```bash
npm test
npm run lint
npm run build
npm run preview
```

## Usage

1. Launch NoiseHunt and explore the built-in demo.
2. Open **Data Import** and select [`test-protected-alerts.csv`](tests/fixtures/regression/test-protected-alerts.csv).
3. Review the import profile, mapping and preview, then import the dataset.
4. Select **All Time** and **All Severities** in the dashboard.
5. Open a rule to investigate its alerts, inspect duplicate groups and view raw and normalized records.

With default duplicate settings, this synthetic regression fixture should produce **11 alerts, 5 rules, 6 duplicate candidates and approximately 18.2% potential reduction**. These numbers describe a test scenario, not a measured reduction in a live SOC.

## How the Analysis Works

Default duplicate grouping uses rule ID, source, source IP, destination IP, username and severity within a five-minute window. Records missing required grouping values are skipped for grouping. Critical, High and Unknown severity groups are protected by default. Duplicate candidates include protected candidates; the estimated reduction excludes them.

NoiseHunt does not suppress or delete SIEM alerts, modify detection rules, or determine whether an incident is harmless. Original rule metadata comes from imported records and is not verified SIEM configuration. Missing metadata is not invented.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| Interface | Tailwind CSS, Lucide, IBM Plex |
| State | Zustand |
| Analytics & Visualization | TypeScript analytics engine, Apache ECharts, TanStack Table |
| Parsing | Papa Parse, JSON / NDJSON parsers |
| Testing | Vitest, ESLint, synthetic QA fixtures |
| Deployment | Docker, Docker Compose, unprivileged NGINX |

## Privacy & Known Limitations

- Alert processing and analytics are designed to run locally in the browser.
- Datasets are held in memory and lost on page refresh; persistent storage is planned.
- Imports are limited to **100,000 records and 50 MiB per file**. Large datasets may slow the interface.
- Vendor profiles have been evaluated with synthetic fixtures rather than a comprehensive collection of real vendor exports.
- Advanced alert and rule analytics, optimization workflows, reports, persistent storage and rule management are planned.
- Basic security checks and local Docker tests have been performed; no independent security audit has been completed. This preview has no authentication or TLS. Do not expose it to untrusted networks or use it as a production security control.

Use synthetic or appropriately authorized and sanitized data. Never submit real alerts, credentials or sensitive organizational information to public issues.

## Roadmap

The next steps include advanced alert analytics, rule analytics, optimization simulation, SOC workload analysis, reporting, persistent storage, rule management and performance optimization.

See the [full roadmap](ROADMAP.md). Priorities may change based on community feedback.

## Community & Feedback

NoiseHunt is being developed for SOC analysts, SIEM engineers, detection engineers and the wider blue-team community. Feedback is welcome, particularly on:

- Which alert-noise patterns are hardest to investigate?
- Which SIEM export formats and fields should be supported next?
- Which analytics, detection tuning workflows or metrics would help your team most?

Share suggestions or report bugs in [GitHub Issues](https://github.com/Vahe24/NoiseHunt/issues). Please use synthetic reproductions or sanitized examples.

| Resource | Description |
| --- | --- |
| [Changelog](CHANGELOG.md) | Release history |
| [Roadmap](ROADMAP.md) | Planned features |
| [Contributing](CONTRIBUTING.md) | Contribution guidelines |
| [Security policy](SECURITY.md) | Reporting security issues |
| [QA fixtures](tests/README.md) | Testing instructions and sample data |
| [Deployment guide](docs/deployment.md) | Local installation and verification |

## License

Licensed under the [GNU Affero General Public License v3.0](LICENSE).

Vendor names identify import targets only. NoiseHunt is an independent project and is not affiliated with those vendors.

---

<div align="center">

**NoiseHunt — Cut the noise. Keep the signal.**

Developed by [Vahe Sargsyan](https://github.com/Vahe24).

</div>
