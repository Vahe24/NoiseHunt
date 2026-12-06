# Contributing to NoiseHunt

Feedback, bug reports, documentation improvements and focused code contributions are welcome.

## Report a bug or propose a feature

Use [GitHub Issues](https://github.com/Vahe24/NoiseHunt/issues). Include the NoiseHunt version or commit, browser and OS, reproduction steps, expected and actual results. For feature requests, explain the SOC workflow and why the change is useful. Search existing issues first.

Use synthetic or sanitized examples only. Never attach actual corporate SIEM logs, credentials, tokens or confidential detection rules. Report security issues privately as described in [SECURITY.md](SECURITY.md).

## Development workflow

Fork and clone the repository. Use Node.js 24 and npm.

```bash
npm ci
npm run dev
```

Create a focused branch. Preserve existing behavior unless a change is intentional and documented. Keep pure analytical logic separate from UI and add tests for changed behavior.

```bash
npm test
npm run lint
npm run build
```

Run relevant manual fixture checks from [tests/README.md](tests/README.md). Performance CSVs can be generated locally with `node scripts/generate-performance.mjs`; do not commit the generated files. Do not commit private data, dependencies or build output.

Open a pull request describing the change, tests performed, any limitations and screenshots using synthetic data where relevant. Contributions are intended to be licensed under the repository's AGPL-3.0 license; do not submit code you lack permission to contribute.
