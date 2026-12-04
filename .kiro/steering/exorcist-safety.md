# Exorcist Safety Steering Rules

- Never execute third-party package lifecycle scripts (`preinstall`, `install`, `postinstall`) on the host OS.
- Always run `docker info` before claiming container isolation; report `unavailable (container isolation daemon inactive)` whenever the daemon is unreachable.
- Preserve existing function exports and API contracts when generating static migration diffs (`request -> native fetch`, `moment -> dayjs`, `lodash -> structuredClone`).
- Reject malformed or unvalidated Exorcism Manifests via strict Zod parsing before touching files.
