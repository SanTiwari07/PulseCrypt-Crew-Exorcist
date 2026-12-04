# Exorcist Agent Spec: Design

## Architecture

- `src/analysis/manifestSchema.ts`: Validates incoming PulseCrypt Exorcism Manifests (`schemaVersion`, `targetPackage`, `recommendedRecipe`).
- `src/migration/recipes.ts`: Applies deterministic, dry-run-safe source transformations over JS/TS files and `package.json` without executing target code.
- `src/isolation/containerRunner.ts`: Probes `docker info` with bounded timeout and rejects host execution of untrusted third-party packages.
- `src/reporting/reportBuilder.ts`: Generates transparent Markdown & JSON remediation summaries separating static diff facts from container verification status.
- `src/cli/exorcise.ts`: Entrypoint invoked with `--manifest <path> --target <dir> [--apply]`.
