# Release Process

This package is released through a hardened, tokenless pipeline:
[release-please](https://github.com/googleapis/release-please) for versioning,
[npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) (OIDC) for authentication, and
[staged publishing](https://docs.npmjs.com/staged-publishing/) for the final approval gate.
**No long-lived npm tokens exist locally or in CI.** Never run `npm publish` locally.

## Day-to-day development

- Use Conventional Commits. When releasable commits (`fix:`, `feat:`, breaking changes)
  land on `main`, release-please automatically creates or updates a release PR
  titled `chore(main): release X.Y.Z`.
- The version is derived from commits: `fix:` → patch, `feat:` → minor,
  `feat!:` / `BREAKING CHANGE:` → major (from 0.x, a breaking change
  releases 1.0.0). To force a specific version, add a
  `Release-As: x.y.z` footer to a commit (an empty commit works):

  ```bash
  git commit --allow-empty -m "chore: release" -m "Release-As: 1.1.0"
  ```

## Releasing

1. **Review and merge the release PR** (version bump + CHANGELOG).
   Note: CI does not run on release PRs (a GITHUB_TOKEN limitation) — this is
   acceptable because the publish job rebuilds and tests everything before publishing.
2. **Approve the `npm` environment deployment** (Actions → the waiting Release run → Review deployments).
3. The publish job rebuilds `dist/` from scratch (`npm run rebuild`) and runs
   `npm stage publish`. release-please creates the GitHub Release and tag.
   The package is now *staged* on npm — not yet public.
4. **Inspect and approve the staged package** (requires 2FA):

   ```bash
   npm stage list japanese-numerals-to-bigint
   npm stage view <stage-id>
   npm stage download <stage-id>   # optional: inspect the tarball
   npm stage approve <stage-id>
   ```

   npm scans the staged package first; approval is rejected until the scan
   has finished, so wait and retry.
   CLI access requires `npm login` first (a 2-hour session; long-lived tokens
   no longer exist). Alternatively, approve on npmjs.com → Staged Packages.
5. **Verify**: the provenance section appears on the npm package page, and
   `npm audit signatures` reports a verified attestation in a consumer project.

## First release (new package)

The package did not exist on npm before its first version, and a Trusted
Publisher can only be registered for a package that exists. So the first
version is published once from a maintainer's machine with a local npm
session, from the release tag that release-please created. From the
second version on, every release goes through the pipeline above.

Requirements: npm CLI 11.21.0 or later (12.2.0 or later on npm 12) with
2FA enabled on the account.

1. Merge the release PR as usual. When the publish job waits for the `npm`
   environment, **reject** the deployment: no Trusted Publisher exists yet,
   so the job cannot authenticate.
2. Build the released tag and stage it from a clean checkout:

   ```bash
   git fetch --tags origin
   git switch --detach v1.0.0
   npm ci --ignore-scripts
   npm run rebuild
   npm login                       # 2-hour session
   npm stage publish
   ```

   npm creates the package with a public placeholder version `0.0.0-stage`;
   the real version stays private in staging until it is approved.
3. Inspect and approve it as in step 4 of Releasing (`npm stage list`,
   `npm stage view`, `npm stage approve`).
4. Register the Trusted Publisher and disallow token publishing right away,
   from the repository root:

   ```bash
   npm trust github japanese-numerals-to-bigint --file release.yml --env npm --allow-stage-publish
   npm trust list japanese-numerals-to-bigint
   npm access set mfa=publish japanese-numerals-to-bigint
   ```

   Only `--allow-stage-publish` is given, never `--allow-publish`.
5. **Release the next version from CI within 48 hours.** A Trusted Publisher
   configuration that has not completed its first publish expires after
   48 hours and has to be created again.

The first version has no provenance, since it was not built in CI.

## Changing workflows

Actions are referenced by tag in the workflows, and the commits that actually
run are pinned in `.github/workflows/actions.lock`
([workflow lockfile](https://github.com/github/gh-actions-lock)). The
repository policy "Require lockfile" refuses to start a workflow that uses an
action missing from the lockfile.

- After adding a workflow or changing any `uses:` line, regenerate the lockfile
  and commit it together with the workflow change:

  ```bash
  gh actions-lock            # update .github/workflows/actions.lock
  git diff                   # always read the diff of workflows and actions.lock
  gh actions-lock --verify
  ```

- Dependabot updates the workflow and the lockfile in the same PR.
- Never delete or hand-edit the lockfile to silence an error.

## Precautions

- **Do not sign in to npm with a recovery code before a release.** npm blocks
  publishing (including staged approval) for 72 hours after a recovery-code
  sign-in. Keep a second security key or passkey registered instead.

## Recovery

- **Publish job failed after the GitHub Release was created**: fix the workflow
  on `main`, then re-run via Actions → Release → Run workflow (`workflow_dispatch`)
  with the release tag (e.g. `v1.0.1`) as input. Re-running the failed job would
  reuse the old workflow definition, so use the manual dispatch instead.
  The dispatch uses the workflow from `main` but builds and publishes the code
  at the given tag, so a fix that must be in the package itself needs a new
  release instead.
- **Bad staged package**: `npm stage reject <stage-id>`. The GitHub Release and
  tag already exist and are immutable — accept the version gap and release the
  next number.
- **Published by mistake**: `npm unpublish` within 72 hours, `npm deprecate` after that.

## Configuration map

| Where | What |
|-------|------|
| `.github/workflows/release.yml` | release-please job + publish job (environment `npm`, OIDC, `npm stage publish`). Uses Node.js 26 and its bundled npm (no reinstall), with caching disabled |
| `.github/workflows/actions.lock` / `.github/workflows/actions-lock.yml` | workflow lockfile pinning every action to a commit, and the CI job that verifies it |
| `package.json` | `repository.url`, which must match this repository for trusted publishing and provenance |
| `release-please-config.json` / `.release-please-manifest.json` | release-please manifest-mode configuration (`include-component-in-tag: false` keeps `vX.Y.Z` tags; `initial-version` and `bootstrap-sha` only matter for the first release) |
| npm package settings | Trusted Publisher: repo `twada/japanese-numerals-to-bigint`, workflow `release.yml`, environment `npm`, allowed action `npm stage publish` only. Publishing access: 2FA required, tokens disallowed |
| GitHub repo settings | Environment `npm` (required reviewer, deployment branch `main`), immutable releases enabled, read-only default workflow permissions, Actions policy "Require lockfile" active, squash merge with PR title and description as the commit message |
