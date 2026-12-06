# Manual regression fixtures

Synthetic data only. Use All Time, All Severities and default duplicate settings. Verify all eight basic field mappings, including Username.

| Fixture | Alerts | Rules | Duplicate candidates | Potential reduction |
| --- | ---: | ---: | ---: | ---: |
| test-alerts.csv | 5 | 3 | 2 | 40% |
| test-protected-alerts.csv | 11 | 5 | 6 | 18.2% |
| test-rule-metadata.csv | 5 | 3 | 2 | 40% |

For test-rule-metadata.csv, open Failed Authentication and check the synthetic rule description, logic, type, threshold and time window. Other rules have no supplied rule metadata. These values are examples, not real detection configurations.
