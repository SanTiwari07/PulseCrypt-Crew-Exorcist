<p align="center">
  <img src="docs/assets/banner.png" alt="PulseCrypt Crew Exorcist: Reviewable dependency migrations with evidence" width="100%">
</p>

<p align="center">
  <a href="https://github.com/SanTiwari07/PulseCrypt-Crew-Exorcist/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/SanTiwari07/PulseCrypt-Crew-Exorcist/ci.yml?branch=main&style=flat-square&label=CI&color=285D44" alt="CI status"></a>
  <img src="https://img.shields.io/badge/TypeScript-5.8-221E1D?style=flat-square" alt="TypeScript 5.8">
  <img src="https://img.shields.io/badge/Node.js-20%2B-221E1D?style=flat-square" alt="Node.js 20+">
  <a href="https://github.com/SanTiwari07/PulseCrypt"><img src="https://img.shields.io/badge/ecosystem-PulseCrypt-E95D06?style=flat-square" alt="Main PulseCrypt repository"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-51463E?style=flat-square" alt="MIT License"></a>
</p>

<p align="center">
  <a href="https://github.com/SanTiwari07/PulseCrypt"><b>Main PulseCrypt Repo</b></a>
  &nbsp;&middot;&nbsp;
  <a href="#example-workflow">Example Workflow</a>
  &nbsp;&middot;&nbsp;
  <a href="#migration-support">Recipes</a>
  &nbsp;&middot;&nbsp;
  <a href="#cli-usage">CLI Usage</a>
  &nbsp;&middot;&nbsp;
  <a href="#runtime-verification-and-isolation">Isolation Policy</a>
</p>

**PulseCrypt Crew Exorcist** is the standalone companion CLI and JSON-RPC stdio MCP server for **[PulseCrypt](https://github.com/SanTiwari07/PulseCrypt)**. It validates exported Exorcism Manifests (`pulsecrypt-manifest-*.json`), generates dry-run unified migration diffs for supported packages, and refuses to execute untrusted third-party scripts directly on the host machine.

---

## What Crew Exorcist does

1. **Validates manifest inputs (`src/analysis/manifestSchema.ts`):** Parses exported PulseCrypt JSON manifests with strict Zod schemas before running any file inspection.
2. **Applies deterministic migration recipes (`src/migration/recipes.ts`):** Scans a target directory (ignoring `node_modules` and dotfiles) and drafts static file diffs for registered migration targets (`request`, `moment`, `lodash`), or emits a structured `manual-audit` checklist for other packages.
3. **Separates static diffs from runtime verification:** Emits dry-run patches by default without writing to disk unless `--apply` is explicitly supplied, and always reports whether container-isolated testing is available.
4. **Probes container isolation fail-closed (`src/isolation/containerRunner.ts`):** Runs `docker info --format {{.ServerVersion}}` before permitting runtime dependency execution, explicitly reporting `unavailable (container isolation daemon inactive)` when Docker is absent or stopped.

## Example workflow

The repository includes an end-to-end sample manifest and target application:

1. **Input manifest:** [examples/manifest-request.json](examples/manifest-request.json) (`request` `2.88.2`, risk score `65/100`, `Cursed`)
2. **Target application:** [examples/demo-target-app/](examples/demo-target-app/) (`package.json` and callback-based `src/weatherClient.js`)
3. **CLI invocation:**

```bash
npm run exorcise -- --manifest ./examples/manifest-request.json --target ./examples/demo-target-app
```

4. **Migration result:** Selects recipe `request-to-fetch` (`Native Node 18+ fetch() with AbortController`), removes `"request"` from `package.json`, and rewrites `fetchAlertSummary()` in `src/weatherClient.js` using `fetch()` and an `AbortController` 5-second timeout.
5. **Generated diff preview:** Prints a dry-run unified diff across `package.json` and `src/weatherClient.js` without modifying workspace files on disk.
6. **Verification status:** Probes Docker (`docker info`) and reports `Runtime Verification Status: unavailable (container isolation daemon inactive)` when the daemon is not running, alongside recipe limitations (`callback` call sites become async Promises).

## Terminal screenshots

Real verbatim stdout captured from executing the bundled `request` migration fixture in dry-run report mode and `--json` mode:

<p align="center">
  <img src="docs/screenshots/cli-exorcise-report.png" alt="Terminal output showing PulseCrypt Crew Exorcist report, unified diffs across package.json and weatherClient.js, and Docker unavailable disclosure" width="100%">
</p>

<p align="center">
  <img src="docs/screenshots/cli-json-output.png" alt="Machine-readable --json output showing validated manifest, container isolation status, and structured file patches" width="100%">
</p>

## Migration support

Crew Exorcist intentionally limits automated code rewrites to explicitly registered patterns rather than claiming arbitrary dependency replacement:

| Original package | Recipe ID | Proposed replacement | Supported transformations | Validation method | Known limitations |
|---|---|---|---|---|---|
| `request` | `request-to-fetch` | Native Node 18+ `fetch()` with `AbortController` | Removes `"request"` from `package.json`; rewrites matching `require("request")` function wrappers to `async` `fetch()` + timeout | Zod manifest validation, unified diff preview, container probe | Callers of converted callback functions must be updated to `await`; custom cookie jars or multipart form helpers require manual adapters |
| `moment` | `moment-to-dayjs` | `dayjs` | Replaces `"moment"` with `"dayjs": "^1.11.13"` in `package.json`; rewrites `require`/`import` and `moment(...)` calls to `dayjs(...)` | Zod manifest validation, unified diff preview, container probe | Day.js instances are immutable; formatting/timezone plugins (such as `dayjs/plugin/utc`) must be loaded explicitly |
| `lodash` | `lodash-to-native-es` | Native ES2022 `structuredClone` / `Object` helpers | Removes `"lodash"` entry from `package.json`; replaces `_.cloneDeep(...)` with `structuredClone(...)` and `_.isEmpty(...)` with `Object.keys(...).length === 0` | Zod manifest validation, unified diff preview, container probe | Nullish inputs and non-cloneable function references must be verified against application unit tests |
| Any other package | `manual-audit` | Manual maintainer and script review | Emits checklist report; zero files modified | Zod manifest validation and container probe | No automated AST/text replacement registered; install scripts and upstream repository history require manual inspection |

## Architecture

<p align="center">
  <img src="docs/diagrams/architecture.svg" alt="PulseCrypt Crew Exorcist architecture diagram showing Exorcism Manifest validation, static recipe engine, fail-closed Docker probe, and dry-run diff output" width="100%">
</p>

Editable diagram source is stored at [docs/diagrams/architecture.mmd](docs/diagrams/architecture.mmd).

## Installation

Requires **Node.js 20+** (tested in CI on Node 22). Install with `--ignore-scripts` so dependency installation follows strict least-privilege practice:

```bash
git clone https://github.com/SanTiwari07/PulseCrypt-Crew-Exorcist.git
cd PulseCrypt-Crew-Exorcist
npm install --ignore-scripts
npm run build
```

After building, invoke either via `npm run exorcise -- ...` during development or directly via the compiled `dist/cli/exorcise.js` binary (`exorcise`).

## CLI usage

Verified arguments supported by [src/cli/exorcise.ts](src/cli/exorcise.ts):

```bash
npm run exorcise -- --manifest <path-to-manifest.json> [--target <dir>] [--apply] [--json]
```

| Flag | Required | Default | Behavior |
|---|---|---|---|
| `--manifest <file>` | Yes | none | Path to a valid PulseCrypt Exorcism Manifest JSON file. Exiting with status code `1` prints usage if omitted |
| `--target <dir>` | No | Current working directory | Target project folder scanned for supported source files (`js`, `jsx`, `ts`, `tsx`, `mjs`, `cjs`, and `package.json`) |
| `--apply` | No | `false` (dry-run) | Writes matching migration patches directly to disk. Omitting `--apply` produces preview diffs without touching files |
| `--json` | No | `false` | Emits structured `{ manifest, isolation, recipe, dryRun }` JSON instead of a formatted Markdown report |

Example JSON run on bundled fixtures:

```bash
npm run exorcise -- --manifest ./examples/manifest-request.json --target ./examples/demo-target-app --json
```

## Runtime verification and isolation

1. **A temporary directory is not a security sandbox.** Copying untrusted packages into `os.tmpdir()` and running `npm install` or `npm test` directly still executes arbitrary lifecycle hooks with host filesystem, network, and credential access.
2. **Zero direct host execution of third-party scripts.** All transformations in Crew Exorcist operate via static text/code parsing (`applyMigrationRecipe`) on your workspace without invoking target package scripts on the host.
3. **Fail-closed Docker requirement.** `checkContainerIsolation()` probes `docker info --format {{.ServerVersion}}` (3-second timeout). Runtime dependency testing is restricted to an ephemeral `--network=none --cap-drop=ALL` container workflow with `--ignore-scripts` during resolution.
4. **Honest unavailable reporting.** Whenever Docker Engine is absent or stopped, Crew Exorcist reports `unavailable (container isolation daemon inactive)` and never labels an unexecuted static migration diff as runtime-verified.

## MCP and Kiro integration

Crew Exorcist ships both tracked `.kiro/` engineering specifications and a local JSON-RPC stdio MCP server:

- **MCP server ([.mcp.json](.mcp.json) and [src/mcp/server.ts](src/mcp/server.ts)):** Runs via `npx tsx src/mcp/server.ts` and exposes two tools: `check_container_isolation` and `plan_dependency_exorcism`.
- **Tracked `.kiro/` artifacts:** `.kiro/specs/exorcist-agent/` (`requirements.md`, `design.md`, `tasks.md`), `.kiro/steering/exorcist-safety.md`, and `.kiro/hooks/vitest-exorcist.kiro.hook` define manifest schemas, safety gates, and test triggers.
- **Verification scope:** Crew Exorcist is a standalone TypeScript CLI and stdio MCP server whose JSON-RPC protocol and isolation fail-closed behavior are tested under standard Node.js/Vitest CI rather than requiring a proprietary host Kiro desktop runtime.

## Development and testing

Commands verified against [package.json](package.json) and [.github/workflows/ci.yml](.github/workflows/ci.yml):

```bash
npm run typecheck
npm run test
npm run build
```

Unit tests in [tests/unit/exorcist.test.ts](tests/unit/exorcist.test.ts) verify manifest schema validation, dry-run diff fidelity for `request`, `moment`, and `lodash`, fail-closed Docker probe fallback behavior, and MCP stdio `initialize`, `tools/list`, and `tools/call` responses.

## Relationship with PulseCrypt

| Application | Responsibility |
|---|---|
| **[PulseCrypt](https://github.com/SanTiwari07/PulseCrypt)** | Lockfile parsing, registry intelligence (`osv.dev`, `npm`, `deps.dev/v3alpha`), deterministic `0..100` scoring, Crypt/Ledger visualization, and Exorcism Manifest export |
| **PulseCrypt Crew Exorcist** | Offline manifest validation, static migration recipe execution (`--dry-run` / `--apply`), unified diffs, and container-isolation checks |

## Limitations, license and credits

- **Pattern scope:** Complex dynamic wrappers around `request`, advanced `moment` plugin chains, or multi-argument `lodash` helpers beyond documented patterns require manual code updates after reviewing emitted diffs.
- **Container dependency:** Automated runtime test execution inside an isolated container requires an active Docker Engine daemon on the host machine.

- **Contributors:** [Sanskar Tiwari](https://github.com/SanTiwari07), [Shambhavi Patil](https://github.com/Shambhavi500)
- **Attributions:** [docs/ATTRIBUTIONS.md](docs/ATTRIBUTIONS.md)
- **License:** [MIT License](LICENSE)
