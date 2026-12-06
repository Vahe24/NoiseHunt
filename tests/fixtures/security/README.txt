Synthetic local QA only. No external endpoints or real logs.
01 and 02: 3 records; map Message to Message. Inspect Raw and Normalized event. HTML must appear as literal text, never markup. In browser DevTools console check document.documentElement.getAttribute("data-noisehunt-qa") === null after inspecting. Use a fresh tab if previously tested.
03: 4 records; inspect literal formula-like strings inside NoiseHunt only. Do not open in spreadsheet software. CSV export mitigation is a separate future test.
04: reserved key; reject the unsafe record or file safely, no committed dataset containing this record. In console check Object.prototype.noisehuntQaMarker === undefined.
All tests: no crash, existing datasets remain, normal imports still work.
