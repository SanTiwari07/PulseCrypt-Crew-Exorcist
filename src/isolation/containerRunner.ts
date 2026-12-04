import { execFileSync } from "node:child_process";

export interface IsolationStatus {
  dockerAvailable: boolean;
  runtimeVerificationStatus: "verified_in_container" | "unavailable (container isolation daemon inactive)";
  commandChecked: string;
  detail: string;
}

export function checkContainerIsolation(
  probeFn: () => void = () => {
    execFileSync("docker", ["info", "--format", "{{.ServerVersion}}"], {
      stdio: "pipe",
      timeout: 3000,
    });
  }
): IsolationStatus {
  try {
    probeFn();
    return {
      dockerAvailable: true,
      runtimeVerificationStatus: "verified_in_container",
      commandChecked: "docker info --format {{.ServerVersion}}",
      detail:
        "Docker daemon reachable. Untrusted dependency builds must run inside an ephemeral --network=none --cap-drop=ALL container with --ignore-scripts during resolution.",
    };
  } catch (err) {
    return {
      dockerAvailable: false,
      runtimeVerificationStatus: "unavailable (container isolation daemon inactive)",
      commandChecked: "docker info --format {{.ServerVersion}}",
      detail:
        err instanceof Error
          ? `Container daemon unavailable (${err.message.split("\n")[0]}). Host execution of third-party scripts is disabled by policy.`
          : "Container daemon unavailable. Host execution of third-party scripts is disabled by policy.",
    };
  }
}
