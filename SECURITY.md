# Security Policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| Latest `main` | ✅ |

## Reporting a vulnerability

Please do **not** open a public issue for security vulnerabilities.

Open a private report via GitHub: go to the [Security advisories](https://github.com/Twostrangers/two-strangers/security/advisories/new) page for this repository, or open a [GitHub issue](https://github.com/Twostrangers/two-strangers/issues) asking to be contacted privately.

Include steps to reproduce and the impact you observed. We will review and respond as soon as possible.

## Notes

- Never commit secrets — `.env` is ignored; use `.env.example` as a template.
- Keep dependencies up to date with `npm audit`.
