# NoiseHunt QA

Automated unit tests remain colocated with source files (`src/**/*.test.ts`). Run `npm test` from the repository root.

`fixtures/` contains synthetic manual QA datasets, organized by scenario. The expected results are documented in each directory. These fixtures are not native vendor export samples or production logs. Some files are intentionally empty, malformed or contain security-test strings. Import them into NoiseHunt only; do not open formula-test CSVs in spreadsheet applications. Manual fixture tests are not automatically executed by Vitest.

`performance/` documents the deterministic dataset generator. Generated CSVs must remain untracked.

Never commit real SIEM exports, credentials, customer information or private data.
