# Security Policy

## Supported versions

Security fixes are released for the latest version only.

## Reporting a vulnerability

Please do not report security vulnerabilities through public GitHub issues.

Report them privately through GitHub's
[private vulnerability reporting](https://github.com/twada/japanese-numerals-to-bigint/security/advisories/new)
instead. Include a description of the issue, the affected versions, and a
minimal input or code that reproduces it, if you have one.

This is a project maintained by one person, who will respond as soon as
possible. Once the issue is confirmed, a fix is released and a security
advisory is published, crediting you unless you prefer otherwise.

## Releases

Every release from 1.0.1 on is built and published from GitHub Actions
through npm trusted publishing with provenance, and approved by the
maintainer with 2FA; no long-lived npm token exists. You can verify the
provenance of an installed version with `npm audit signatures`. See
[docs/RELEASE.md](docs/RELEASE.md) for the release process.
