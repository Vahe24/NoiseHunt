# Security policy

## Scope

NoiseHunt v0.0.1 is an Early Preview, intended for local evaluation. Security fixes will be considered for the current development branch and latest preview; there is no guaranteed support schedule or response SLA.

## Reporting a vulnerability

Use the repository's Security tab and private vulnerability reporting if enabled. If private reporting is unavailable, open a minimal issue requesting a private reporting channel, without revealing exploit details or sensitive information.

Include the affected version or commit, impact, reproduction steps using synthetic data, and a suggested mitigation if known. Please do not publish vulnerability details or sensitive evidence before the maintainer has had an opportunity to investigate. Do not test systems or datasets without authorization.

## Data handling

Use authorized, preferably synthetic data. Imported alerts are processed in browser memory in the current architecture. Browser extensions, screenshots, developer tools and the host environment can still expose data. The default Docker configuration binds to localhost; do not expose the preview publicly. Never attach real SIEM exports or credentials to issues.

Basic checks cover literal HTML rendering, reserved JSON keys and formula-like input. They are not a comprehensive security audit. CSV export security will require separate validation when export is implemented.
