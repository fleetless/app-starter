# Changelog

What changed in the template. A copy made with "Use this template" keeps
none of this repository's history, so this file and the release tags are
how you find what changed since you copied, and what to port. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); the
versions follow [semver](https://semver.org/spec/v2.0.0.html) over what a
copy has to change.

## [Unreleased]

### Changed

- The README, `AGENT-SETUP.md`, `CONTRIBUTING.md` and `SECURITY.md` say the
  same in plainer words. The prompt block in
  `AGENT-SETUP.md` is unchanged. The README no longer says Fleetless has no UI
  for app users: it hosts the pages behind a mailed link and the MCP sign-in
  until the app's Sign-in page points them at the starter.

### Security

- The dependencies moved up within their ranges:
  Nuxt 4.7.1, Vite 8.4.1, Vue 3.5.47, Nuxt UI 4.13.1 and the rest of the
  lockfile. `pnpm audit --prod` drops from 103 advisories, 4 of them critical,
  to 2. Both are in minimatch, which only Nuxt's build pulls in; it is not in
  `.output`. tar, another package of that build, is held at 8 by an override in
  `pnpm-workspace.yaml`, since its fixes stop there. Nuxt 4.7.1 needs Node
  22.22.3 or later within 22 (its `engines`: `^22.22.3 || ^24.15.0 ||
  >=26.0.0`). Port it: copy the override, then `pnpm update` in your copy, on
  a Node that new.

- node-forge, tar, minimatch and glob moved up within their ranges. Only
  Nuxt's build pulls them in, and none of them is in `.output`. Two advisories
  on glob are fixed in glob 15 only, which Nuxt's file tracer does not take
  yet, so the audit's allowlist names them. `packageManager` names pnpm
  12.10.0. Port it: set the same `packageManager`, then run
  `pnpm update node-forge tar minimatch @isaacs/nonrecursive-glob-match glob`
  in your copy.

## [1.7.0] — 2026-11-28

### Added

- **The MCP consent page names where a client comes from and where the answer
  goes**. A client may use the HTTPS URL of its
  Client ID Metadata Document as `client_id`; `/mcp/:interaction` shows the
  domain that document came from, the host the answer is sent to, and a
  warning when that host is this computer. **Account › Connections** shows the
  domain beside the client's name. Port it: both pages read the new
  `client_id_host`, `redirect_uri_host` and `redirect_uri_loopback` fields.

- `docker-compose.yaml`: `docker compose up` runs the dev server in a
  container, with hot reload, on a machine with Docker and no Node.
  Dependencies and Nuxt's generated files stay in named volumes. `PORT` and
  `CHOKIDAR_USEPOLLING` in `.env` move the port and turn on polling. The
  README's "Run it" says how.

### Fixed

- `AGENT-SETUP.md` runs to its report on Basic: the app's MCP server is a
  question in step 1 (it needs Plus), not a call that is refused
  `plan_required` and stops the run.
- `AGENT-SETUP.md` asks for the addresses of the app's legal notice and
  privacy policy and sets them with `set_urls` before it invites anyone; the
  cloud lets nobody in without both. Without them it invites nobody and says
  where to add them in the console. "What you do afterwards" names
  `docker compose up` beside `pnpm dev`.
- The README's console steps name the legal notice and the privacy policy:
  six settings, not five. Without both, an invitation, a registration and an
  accepted invitation answer `legal_links_missing`.
- `@fleetless/sdk` 5.2.1.

## [1.6.0] — 2026-11-06

### Added

- `collections.yaml`, the schema of the app's own data, with one collection: a
  logbook per robot. A Logbook tab on the robot page lists the entries newest
  first, follows them live, reads the list again when a lost connection comes
  back (entries written meanwhile are not replayed) and adds new ones, as far
  as the role's `access` in the file allows. It reads the list when the cloud
  has confirmed the live subscription (the SDK's `onReady`), the first time and
  after every reconnect, so no entry falls between the list and the changes
  that follow; when the confirmation has not come after a few seconds it reads
  the list once anyway, and again when the confirmation arrives. The README's
  "Data: collections" explains how to publish it.
- Sentences for the refusals of a record write: `required_missing`,
  `record_changed`, and `plan_limit` when it is the collection data that is
  full.

### Changed

- The SDK dependency is pinned to 5.1.0, the release with `client.collections`
  that the Logbook tab reads and writes through.

## [1.5.0] — 2026-11-06

### Changed

- `AGENT-SETUP.md` and the README use organization roles. The prompt no longer
  creates an Operator role with per-robot grants: it reads the organization's
  roles, uses `operate`, sets it as the app's `default_role` with `set_access`,
  invites the first user with that role, and reports what the role reaches on
  every attached robot with `effective_rights`. The README's Settings and
  Roles steps become the Access and Roles steps: the default role is on the
  app's Access page, and rights live in each robot's `fleetless.yaml` and the
  organization's defaults. Needs a Fleetless cloud with organization roles.
- The SDK dependency is pinned to 5.0.0. Its datasheet names the
  run-history capability `job_history`, so the robot page's Activity tab reads
  `sheet.capabilities.job_history` (`app/utils/datasheet.ts`) instead of
  `action_history`; port that line if you changed the tabs. A robot list that
  is empty for your role now points to View as role on the app's Access page.

## [1.4.0] — 2026-11-04

### Added

- Account › Security now shows the app's two-factor policy before setup or
  removal, including its required label. Invitations announce required setup
  before acceptance.

### Changed

- Policy reads that fail or omit a valid two-factor policy show Retry and
  withhold Security actions and invitation acceptance until a successful read.
  A refused read keeps its own sentence, such as a rate limit's wait. The
  sign-in form does not need the policy and keeps working without one.
- The SDK dependency is pinned to 4.6.0 for `SignInMethods.twoFactor`.
- `AGENT-SETUP.md` now calls the bundled MCP tools with explicit actions and
  looks up each action's exact inputs with `docs.describe` before using it.
- `sdk-bump.yml` pins an `@fleetless/sdk` version only once it is promoted
  to production, never a release still on npm's `staging` dist-tag alone. It now runs on the
  `sdk-promoted` dispatch the promotion to production sends, not on
  sdk's own release; `scripts/promoted.mjs` is the gate.

## [1.3.0] — 2026-10-05

### Added

- A 3D tab on the robot page renders the robot's synced URDF, its textures
  and `.dae`-embedded images included, with `assets.prepareUrdfScene`. It
  moves the joints from a `joint_states` datapoint when the role grants it.
  `three` and `urdf-loader` are pinned exactly.

## [1.2.0] — 2026-10-04

### Added

- A sentence for `plan_limit`, "This app has no room for another user on its plan.", on the OIDC callback and on registration, where the organisation's plan is full. `quota_exceeded` keeps "This app has reached its user limit." for the protection ceiling.

### Changed

- `@fleetless/sdk` 4.4.0, which recognises `plan_limit` from a federated sign-in.

## [1.1.0] — 2026-10-02

### Added

- Sign-in by emailed code, beside or instead of the password, as the app's Sign-in page says.
- Two-factor: the challenge and recovery code at sign-in, the setup an app can require, and Account › Security to turn it on or off.
- The invitation asks for no password when the app signs in by email code only.

### Changed

- `@fleetless/sdk` 4.3.0. Every sign-in step answers a result that can ask for a second factor; the token pages follow it.
- The URL step in the README and AGENT-SETUP.md is optional: Fleetless's hosted pages answer mailed links and the MCP sign-in until the starter runs somewhere reachable.

## [1.0.0] — 2026-09-24

### Added

- This changelog and releases: the template is versioned from 1.0.0 on.
