#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { parseExorcismManifest } from "../analysis/manifestSchema.js";
import { checkContainerIsolation } from "../isolation/containerRunner.js";
import { applyMigrationRecipe } from "../migration/recipes.js";
import { formatRemediationReport } from "../reporting/reportBuilder.js";

function parseArgs(argv: string[]) {
  let manifestPath = "";
  let targetDir = process.cwd();
  let apply = false;
  let jsonOutput = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--manifest" && argv[i + 1]) {
      manifestPath = argv[++i];
    } else if (arg === "--target" && argv[i + 1]) {
      targetDir = argv[++i];
    } else if (arg === "--apply") {
      apply = true;
    } else if (arg === "--json") {
      jsonOutput = true;
    }
  }

  return { manifestPath, targetDir, apply, jsonOutput };
}

function main() {
  const { manifestPath, targetDir, apply, jsonOutput } = parseArgs(process.argv.slice(2));
  if (!manifestPath) {
    console.error(
      "Usage: exorcise --manifest <pulsecrypt-manifest.json> [--target <dir>] [--apply] [--json]"
    );
    process.exit(1);
  }

  const absManifest = path.resolve(manifestPath);
  const absTarget = path.resolve(targetDir);
  const raw = fs.readFileSync(absManifest, "utf8");
  const manifest = parseExorcismManifest(raw);
  const isolation = checkContainerIsolation();
  const recipe = applyMigrationRecipe(absTarget, manifest.targetPackage.name, apply);

  if (jsonOutput) {
    console.log(JSON.stringify({ manifest, isolation, recipe, dryRun: !apply }, null, 2));
    return;
  }

  const report = formatRemediationReport({
    manifest,
    recipe,
    isolation,
    dryRun: !apply,
  });

  console.log(report);
}

main();
