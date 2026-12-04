import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseExorcismManifest } from "../../src/analysis/manifestSchema.js";
import { checkContainerIsolation } from "../../src/isolation/containerRunner.js";
import { applyMigrationRecipe } from "../../src/migration/recipes.js";
import { formatRemediationReport } from "../../src/reporting/reportBuilder.js";

describe("PulseCrypt Crew Exorcist", () => {
  it("parses valid Exorcism Manifests and rejects malformed JSON", () => {
    const manifestPath = path.resolve("examples/manifest-request.json");
    const manifest = parseExorcismManifest(fs.readFileSync(manifestPath, "utf8"));
    expect(manifest.targetPackage.name).toBe("request");
    expect(manifest.recommendedRecipe).toBe("request-to-fetch");

    expect(() => parseExorcismManifest("{ bad json")).toThrow(/Invalid JSON/);
  });

  it("generates request -> native fetch static diff in dry-run without touching files", () => {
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
    const result = applyMigrationRecipe(tmpDir, "request", false);

    expect(result.recipeId).toBe("request-to-fetch");
    expect(result.patches.length).toBe(2);
    expect(result.patches.some((p) => p.unifiedDiff.includes("AbortController"))).toBe(true);
    // Dry run keeps disk unmodified
    expect(fs.readFileSync(path.join(tmpDir, "src/weatherClient.js"), "utf8")).toBe(beforeJs);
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
});
