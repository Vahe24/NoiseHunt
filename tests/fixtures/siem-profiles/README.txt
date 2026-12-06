NoiseHunt QA 10.12.3 - Multi-SIEM profile tests
All data are synthetic. These are profile-shaped fixtures, not verified native vendor exports.
These profile-shaped fixtures are versioned for manual QA. No source changes are required.
Use All Time, All Severities, default duplicate/storm configuration.
01-04: confirm the intended profile, check mapping, then Preview and Import.
For Wazuh select /rule/level as Severity and tick Confirm Wazuh 4.x numeric rule.level scale.
The level 0 records are intentional edge cases; imported as Unknown, not typical native Wazuh alerts.
Sentinel includes illustrative flattened IP/username/AnalyticsRuleId fields, not a guarantee of the actual SecurityAlert export schema. If necessary map sourceIp, destinationIp, username manually. ProviderName is Source; ProductName is Product, not Source.
Expected 01-04: 12 total, 6 rules, 6 duplicate candidates, 4 protected candidates, 2 reducible, 0 storms, 16.7% reduction, 12 accepted / 0 rejected. Severity Critical 3, High 2, Medium 3, Low 1, Info 1, Unknown 2. Unknown may generate warnings; no classification supplied.
05: Splunk urgency only. Severity must remain Not mapped; both alerts Unknown.
06: Trellix numeric severity without a defined numeric scale. Both alerts Unknown.
05-06: 2 accepted, 1 rule, 1 duplicate candidate, 1 protected candidate, 0% reduction, 0 storms. Warnings allowed.
Validate the raw and normalized values. Never map urgency to severity simply to remove a warning.
