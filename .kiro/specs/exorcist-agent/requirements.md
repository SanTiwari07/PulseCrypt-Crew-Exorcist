# Exorcist Agent Spec: Requirements

1. Consume exported `pulsecrypt-manifest-*.json` files strictly validated with Zod.
2. Perform static AST/text inspection and generate deterministic replacement diffs (`request -> native fetch`, `moment -> dayjs`, `lodash -> native ES2022 helpers`).
3. Enforce execution boundary: never install or execute third-party dependencies with host `npm install` scripts enabled (`--ignore-scripts` for manifest resolution only).
4. Probe Docker daemon status before attempting isolated container test execution; if container isolation is unavailable, omit untrusted runtime claims and report `unavailable (container isolation daemon inactive)` explicitly.
