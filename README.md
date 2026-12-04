# PulseCrypt Crew Exorcist

Isolated Kiro Crew companion CLI for **PulseCrypt**. Consumes exported `pulsecrypt-manifest-*.json` Exorcism Manifests from the web Crypt Scanner, generates deterministic static migration diffs, and enforces container-isolation checks before any third-party script execution.

## Security Boundary

1. **Zero host execution of untrusted packages:** Target repositories are transformed via static AST/text analysis only. Lifecycle scripts (`preinstall`, `install`, `postinstall`) are never executed on the host.
2. **Fail-closed container isolation check:** Before running isolated verification, `checkContainerIsolation()` probes `docker info`. When Docker is inactive, runtime verification is explicitly labeled `unavailable (container isolation daemon inactive)` rather than simulated or executed unsandboxed.

## Quickstart

```bash
npm install
npm run typecheck
npm run test
npm run build

# Generate a dry-run migration diff report against the bundled sample target:
npm run exorcise -- --manifest ./examples/manifest-request.json --target ./examples/demo-target-app
```

## Supported Recipes

| Package | Recipe | Migration Target |
| :--- | :--- | :--- |
| `request` | `request-to-fetch` | Native Node 18+ `fetch()` with `AbortController` timeout |
| `moment` | `moment-to-dayjs` | `dayjs` import & instantiation rewrite |
| `lodash` | `lodash-to-native-es` | Native `structuredClone()` and `Object` helpers |
| Any other package | `manual-audit` | Structured remediation checklist |

## License

MIT License. See [LICENSE](./LICENSE).
