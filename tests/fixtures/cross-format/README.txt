NoiseHunt — STEP 10.12.1 / Cross-format regression

All four files contain the exact same 11 synthetic alerts. No real SIEM data.
Import each independently, with identical mapping, All Time, All Severities, default duplicate configuration.
JSON field paths are JSON Pointers (e.g. /Last Time). CSV headers do not have a slash.
Expected: 11 accepted, 0 rejected; 5 active rules; 4 duplicate groups; 6 candidates (4 protected, 2 non-protected); 0 storms; 9 remaining in simulation; potential reduction 18.2%.
Severity: Critical 3, High 2, Medium 3, Low 1, Info 0, Unknown 2.
Mapping: timestamp=Last Time; ruleId=Signature ID; ruleName=Alert Name; severity=Severity; source=Data Source; sourceIp=Src IP; destinationIp=Dst IP; username=Username. Classification is not mapped.
Unknown severity is intentional; a warning about unknown severity is acceptable.
These synthetic fixtures are intentionally versioned under tests/fixtures/.
The fixture contents were verified using Python CSV/JSON decoding and independent grouping counts; application behavior must be verified locally.
