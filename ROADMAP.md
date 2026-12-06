# Roadmap

NoiseHunt evolves through small, tested releases. Priorities and version boundaries may change based on community feedback. This is a proposal, not a delivery commitment.

| Target | Focus |
| --- | --- |
| v0.0.1 | Early Preview: core import, dashboard, duplicate and storm analysis, investigation, Docker deployment |
| v0.0.2 | Advanced Alert Analytics |
| v0.0.3 | Rule Analytics |
| v0.0.4 | Optimization Lab: explainable simulations and candidate recommendations |
| v0.0.5 | SOC Workload and Reports, including safe exports |
| v0.0.6 | Persistent local storage |
| v0.0.7 | Rule Management: import, edit and version original rule definitions locally |
| v0.0.8 | Performance profiling, memory optimization and background computation |
| v0.1.0 | First broader MVP after regression, security and deployment validation |

## Design commitments

- Local-first, self-hosted and open-source; no mandatory cloud or paid AI services.
- Preserve original alert evidence and distinguish original SIEM detection logic from NoiseHunt grouping.
- Treat recommendations as reviewable simulations, not automatic suppression.
- Link rule metadata to its source/provider, dataset and rule identity; never fabricate missing configuration.
- Measure performance before raising import limits. Review export formula-injection safeguards before shipping CSV reports.

Suggest a feature through [GitHub Issues](https://github.com/Vahe24/NoiseHunt/issues). Describe the SOC workflow, expected value and a synthetic example when possible.
