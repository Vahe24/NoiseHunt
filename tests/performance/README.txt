NoiseHunt QA 10.12.4 - Performance fixtures (synthetic only)

Generated datasets are not committed. No source changes.
Import each CSV using Trellix-style headers, textual severity, All Time,
All Severities, default duplicate/storm configuration. Confirm mapping of all
8 columns including Username. Unknown is intentional. Each consecutive group
contains 5 records with identical grouping fields; 50% of groups are protected.
200 alerts per fixed UTC 5-minute window, consecutive windows form one storm
under the documented default hybrid detection (static threshold 100).

Records  Rules  Groups  Candidates  Protected candidates  Reducible  Remaining  Reduction  Storms
1000     10     200     800         400                   400        600        40%        1
10000    10     2000    8000        4000                  4000       6000       40%        1
50000    10     10000   40000       20000                 20000      30000      40%        1
100000   10     20000   80000       40000                 40000      60000      40%        1
100001: must fail the 100000-row limit; no partial dataset may be silently created.
All valid files: accepted = records; rejected = 0.
Measure upload-to-mapping, preview, import-to-dashboard and rule detail opening.
Record browser memory and UI freezes if possible. No target time guaranteed.
Test one file at a time; refresh between runs to avoid accumulation in memory.
After limit failure verify a previously imported small dataset remains usable.
These are expected outcomes, not measured application results.
From the repository root: node scripts/generate-performance.mjs
Default output: tests/performance/generated/ (gitignored). Optional output directory: node scripts/generate-performance.mjs <directory>
