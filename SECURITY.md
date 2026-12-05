# Security policy

## Reporting a vulnerability
Please **do not open a public issue**. Report privately via GitHub's "Report a vulnerability" (Security Advisories) on this repository. A dedicated security mailbox will be added before the pilot.

Include: affected component, steps to reproduce, impact, and any proof-of-concept. We acknowledge within 72 hours and aim to fix critical issues within 14 days.

## Scope
- The web app, the sensing worker, the API, workers, and the infrastructure configuration in this repository.
- Of particular interest: any way to exfiltrate video, images or landmarks from the client; cross-user data access (RLS bypass, agent tool abuse, prompt injection that reads other users' data); token or key exposure; k-anonymity bypass in team aggregates.

## Supported versions
Only the latest `main` is supported during the hackathon and pilot.

Design details: [docs/security-privacy.md](docs/security-privacy.md).
