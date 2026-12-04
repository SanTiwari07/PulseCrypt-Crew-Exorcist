import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { parseExorcismManifest } from "../../src/analysis/manifestSchema.js";
import { checkContainerIsolation } from "../../src/isolation/containerRunner.js";
import { handleMcpRequest } from "../../src/mcp/server.js";
import { applyMigrationRecipe } from "../../src/migration/recipes.js";
import { formatRemediationReport } from "../../src/reporting/reportBuilder.js";

describe("PulseCrypt Crew Exorcist", () => {
  it("parses valid Exorcism Manifests and rejects malformed JSON or schema violations", () => {
    const manifestPath = path.resolve("examples/manifest-request.json");
    const manifest = parseExorcismManifest(fs.readFileSync(manifestPath, "utf8"));
    expect(manifest.targetPackage.name).toBe("request");
    expect(manifest.recommendedRecipe).toBe("request-to-fetch");

    expect(() => parseExorcismManifest("{ bad json")).toThrow(/Invalid JSON/);
    expect(() => parseExorcismManifest(JSON.stringify({ schemaVersion: "2.0" }))).toThrow();
  });

  it("generates request -> native fetch static diff in dry-run without touching files and produces syntactically valid JS on apply", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "exorcist-req-"));
    fs.mkdirSync(path.join(tmpDir, "src"), { recursive: true });
    fs.copyFileSync(
      path.resolve("examples/demo-target-app/package.json"),
      path.join(tmpDir, "package.json")
    );
    fs.copyFileSync(
      path.resolve("examples/demo-target-app/src/weatherClient.js"),
      path.join(tmpDir, "src/weatherClient.js")
    );

    const beforeJs = fs.readFileSync(path.join(tmpDir, "src/weatherClient.js"), "utf8");
    const dryRes = applyMigrationRecipe(tmpDir, "request", false);

    expect(dryRes.recipeId).toBe("request-to-fetch");
    expect(dryRes.patches.length).toBe(2);
    expect(dryRes.patches.some((p) => p.unifiedDiff.includes("AbortController"))).toBe(true);
    expect(fs.readFileSync(path.join(tmpDir, "src/weatherClient.js"), "utf8")).toBe(beforeJs);

    // Apply on temp copy and verify syntactic validity of both package.json and weatherClient.js
    applyMigrationRecipe(tmpDir, "request", true);
    const updatedPkg = JSON.parse(fs.readFileSync(path.join(tmpDir, "package.json"), "utf8"));
    expect(updatedPkg.dependencies.request).toBeUndefined();

    const updatedJs = fs.readFileSync(path.join(tmpDir, "src/weatherClient.js"), "utf8");
    expect(() => new vm.Script(updatedJs)).not.toThrow();
    expect(updatedJs).toContain("async function fetchAlertSummary");
    expect(updatedJs).not.toContain('require("request")');
  });

  it("supports moment -> dayjs and lodash -> structuredClone migrations", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "exorcist-mod-"));
    fs.writeFileSync(
      path.join(tmpDir, "helpers.js"),
      `const moment = require("moment");\nconst a = moment().toISOString();\nconst copy = _.cloneDeep(obj);\n`,
      "utf8"
    );

    const momentRes = applyMigrationRecipe(tmpDir, "moment", false);
    expect(momentRes.patches[0].unifiedDiff).toContain('require("dayjs")');

    const lodashRes = applyMigrationRecipe(tmpDir, "lodash", false);
    expect(lodashRes.patches[0].unifiedDiff).toContain("structuredClone(obj)");
  });

  it("honestly marks runtime verification unavailable when container daemon is inactive", () => {
    const status = checkContainerIsolation(() => {
      throw new Error("connect ENOENT //./pipe/dockerDesktopLinuxEngine");
    });

    expect(status.dockerAvailable).toBe(false);
    expect(status.runtimeVerificationStatus).toBe(
      "unavailable (container isolation daemon inactive)"
    );

    const manifest = parseExorcismManifest(
      fs.readFileSync(path.resolve("examples/manifest-request.json"), "utf8")
    );
    const recipe = applyMigrationRecipe(path.resolve("examples/demo-target-app"), "request", false);
    const report = formatRemediationReport({ manifest, recipe, isolation: status, dryRun: true });
    expect(report).toContain("unavailable (container isolation daemon inactive)");
  });

  it("exposes initialize, tools/list, and plan_dependency_exorcism over Kiro MCP stdio protocol", () => {
    const initRes = handleMcpRequest({ jsonrpc: "2.0", id: 1, method: "initialize" });
    expect("result" in initRes && initRes.result.serverInfo.name).toBe("pulsecrypt-crew-exorcist");

    const listRes = handleMcpRequest({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    expect("result" in listRes && listRes.result.tools.length).toBe(2);

    const manifestJson = fs.readFileSync(path.resolve("examples/manifest-request.json"), "utf8");
    const callRes = handleMcpRequest({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "plan_dependency_exorcism",
        arguments: {
          manifestJson,
          targetDir: path.resolve("examples/demo-target-app"),
        },
      },
    });
    expect("result" in callRes && !("isError" in callRes.result)).toBe(true);

    const badCall = handleMcpRequest({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "plan_dependency_exorcism",
        arguments: { manifestJson: "{invalid", targetDir: "." },
      },
    });
    expect("result" in badCall && "isError" in badCall.result && badCall.result.isError).toBe(true);
  });
});
