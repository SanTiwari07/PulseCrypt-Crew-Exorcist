# PulseCrypt Crew Exorcist

Companion Kiro Crew CLI and Model Context Protocol (MCP) agent server for **[PulseCrypt](https://github.com/SanTiwari07/PulseCrypt)**. Consumes exported `pulsecrypt-manifest-*.json` Exorcism Manifests from the web Crypt Scanner, produces deterministic static migration diffs, and enforces container-isolation probing before any third-party dependency execution.

## Architecture & Kiro Integration

- **Spec-Driven Design (`.kiro/`):** Root `.kiro/specs/exorcist-agent/`, `.kiro/steering/exorcist-safety.md`, and `.kiro/hooks/vitest-exorcist.kiro.hook` enforce static safety boundaries and automatic test execution.
- **MCP Agent Server (`.mcp.json` & `src/mcp/server.ts`):** Exposes `check_container_isolation` and `plan_dependency_exorcism` over JSON-RPC stdio so Kiro agents can plan dependency migrations deterministically.
- **CLI Workflow (`src/cli/exorcise.ts`):** Supports Markdown remediation reports (`--manifest <file> --target <dir>`) as well as machine-readable `--json` output and optional disk application (`--apply`).

## Security Boundary

1. **Zero host execution of third-party lifecycle hooks:** Target files are rewritten cleanly via static AST/text analysis (`applyMigrationRecipe`). No untrusted `preinstall`, `install`, or `postinstall` script ever runs on the host.
2. **Fail-closed container isolation verification:** `checkContainerIsolation()` probes `docker info --format {{.ServerVersion}}` before permitting runtime tests. When Docker Desktop is inactive, output explicitly reports `unavailable (container isolation daemon inactive)` rather than simulating container execution.

## Installation & Verification

```bash
git clone https://github.com/SanTiwari07/PulseCrypt-Crew-Exorcist.git
cd PulseCrypt-Crew-Exorcist
npm install --ignore-scripts

npm run typecheck
npm run test
npm run build
```

## Example Usage

```bash
# Dry-run diff generation on bundled Express demo app
npm run exorcise -- --manifest ./examples/manifest-request.json --target ./examples/demo-target-app

# Machine-readable JSON plan
npm run exorcise -- --manifest ./examples/manifest-request.json --target ./examples/demo-target-app --json
```

## Supported Recipes

| Flagged Package | Recipe ID | Target Replacement |
| :--- | :--- | :--- |
| `request` | `request-to-fetch` | Native Node 18+ `fetch()` with `AbortController` timeout |
| `moment` | `moment-to-dayjs` | `dayjs` import and call-site rewrite |
| `lodash` | `lodash-to-native-es` | `structuredClone()` and native ES2022 helpers |
| Other packages | `manual-audit` | Structured remediation checklist |

## Known Limitations

- Automated recipes cover common CommonJS/ESM call patterns (`request`, `moment`, `lodash`) cleanly; custom middleware signatures require manual follow-up noted in each report.
- Containerized test verification requires an active Docker daemon on the host machine.

## License

MIT License. See [LICENSE](./LICENSE).
