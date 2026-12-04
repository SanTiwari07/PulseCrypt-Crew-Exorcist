import fs from "node:fs";
import path from "node:path";

export interface FilePatch {
  relativePath: string;
  originalContent: string;
  updatedContent: string;
  unifiedDiff: string;
}

export interface RecipeResult {
  recipeId: string;
  targetPackage: string;
  replacement: string;
  patches: FilePatch[];
  limitations: string[];
}

function buildUnifiedDiff(relPath: string, before: string, after: string): string {
  const beforeLines = before.split("\n");
  const afterLines = after.split("\n");
  const lines = [`--- a/${relPath}`, `+++ b/${relPath}`];
  for (const l of beforeLines) lines.push(`-${l}`);
  for (const l of afterLines) lines.push(`+${l}`);
  return lines.join("\n");
}

function collectSourceFiles(targetDir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(targetDir)) return results;

  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (/\.(js|jsx|ts|tsx|mjs|cjs)$/.test(entry.name) || entry.name === "package.json") {
        results.push(fullPath);
      }
    }
  };

  walk(targetDir);
  return results;
}

export function applyMigrationRecipe(
  targetDir: string,
  packageName: string,
  applyToDisk: boolean
): RecipeResult {
  const files = collectSourceFiles(targetDir);
  const patches: FilePatch[] = [];

  if (packageName === "request") {
    for (const file of files) {
      const original = fs.readFileSync(file, "utf8");
      let updated = original;

      if (path.basename(file) === "package.json") {
        try {
          const pkg = JSON.parse(original) as {
            dependencies?: Record<string, string>;
            devDependencies?: Record<string, string>;
          };
          if (pkg.dependencies?.request) delete pkg.dependencies.request;
          if (pkg.devDependencies?.request) delete pkg.devDependencies.request;
          updated = JSON.stringify(pkg, null, 2) + "\n";
        } catch {
          updated = original;
        }
      } else if (original.includes('require("request")') || original.includes("require('request')")) {
        let stripped = original.replace(/const\s+\w+\s*=\s*require\(["']request["']\);\r?\n?/g, "");
        const fnMatch = /function\s+(\w+)\s*\([^)]*\)\s*\{/.exec(stripped);
        if (fnMatch) {
          const fnStart = fnMatch.index;
          const openBraceIdx = stripped.indexOf("{", fnStart);
          let depth = 0;
          let fnEnd = -1;
          for (let i = openBraceIdx; i < stripped.length; i++) {
            if (stripped[i] === "{") depth++;
            else if (stripped[i] === "}") {
              depth--;
              if (depth === 0) {
                fnEnd = i;
                break;
              }
            }
          }
          if (fnEnd !== -1 && stripped.slice(fnStart, fnEnd + 1).includes("request(")) {
            const replacementFn = `async function ${fnMatch[1]}(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}`;
            stripped = stripped.slice(0, fnStart).trimStart() + replacementFn + stripped.slice(fnEnd + 1);
          }
        }
        updated = stripped;
      }

      if (updated !== original) {
        const rel = path.relative(targetDir, file).replace(/\\/g, "/");
        patches.push({
          relativePath: rel,
          originalContent: original,
          updatedContent: updated,
          unifiedDiff: buildUnifiedDiff(rel, original, updated),
        });
        if (applyToDisk) fs.writeFileSync(file, updated, "utf8");
      }
    }

    return {
      recipeId: "request-to-fetch",
      targetPackage: "request",
      replacement: "Native Node 18+ fetch() with AbortController",
      patches,
      limitations: [
        "Callback-based request() call sites converted to async Promise returns must be awaited by callers.",
        "Custom cookie jars or multi-part form helpers require explicit adapters.",
      ],
    };
  }

  if (packageName === "moment") {
    for (const file of files) {
      const original = fs.readFileSync(file, "utf8");
      let updated = original;
      if (path.basename(file) === "package.json") {
        updated = original.replace(/"moment":\s*"[^"]+"/g, '"dayjs": "^1.11.13"');
      } else if (original.includes("moment")) {
        updated = original
          .replace(/require\(["']moment["']\)/g, 'require("dayjs")')
          .replace(/from\s+["']moment["']/g, 'from "dayjs"')
          .replace(/\bmoment\(/g, "dayjs(");
      }
      if (updated !== original) {
        const rel = path.relative(targetDir, file).replace(/\\/g, "/");
        patches.push({
          relativePath: rel,
          originalContent: original,
          updatedContent: updated,
          unifiedDiff: buildUnifiedDiff(rel, original, updated),
        });
        if (applyToDisk) fs.writeFileSync(file, updated, "utf8");
      }
    }

    return {
      recipeId: "moment-to-dayjs",
      targetPackage: "moment",
      replacement: "dayjs (with required plugins such as utc/timezone)",
      patches,
      limitations: [
        "Day.js uses immutable date instances and explicit plugin loading (.extend(utc)) for advanced formatting.",
      ],
    };
  }

  if (packageName === "lodash") {
    for (const file of files) {
      const original = fs.readFileSync(file, "utf8");
      let updated = original;
      if (path.basename(file) === "package.json") {
        updated = original.replace(/\s*"lodash":\s*"[^"]+",?\r?\n?/g, "\n");
      } else if (original.includes("lodash") || original.includes("_.")) {
        updated = original
          .replace(/_\.cloneDeep\(([^)]+)\)/g, "structuredClone($1)")
          .replace(/_\.isEmpty\(([^)]+)\)/g, "(Object.keys($1 ?? {}).length === 0)");
      }
      if (updated !== original) {
        const rel = path.relative(targetDir, file).replace(/\\/g, "/");
        patches.push({
          relativePath: rel,
          originalContent: original,
          updatedContent: updated,
          unifiedDiff: buildUnifiedDiff(rel, original, updated),
        });
        if (applyToDisk) fs.writeFileSync(file, updated, "utf8");
      }
    }

    return {
      recipeId: "lodash-to-native-es",
      targetPackage: "lodash",
      replacement: "Native ES2022 structuredClone / Object helpers",
      patches,
      limitations: [
        "Verify null/undefined behavior and non-cloneable function references when adopting structuredClone().",
      ],
    };
  }

  return {
    recipeId: "manual-audit",
    targetPackage: packageName,
    replacement: "Manual maintainer and dependency review",
    patches: [],
    limitations: [
      `No automated static migration recipe is registered for "${packageName}". Review install scripts and upstream repository history before upgrading.`,
    ],
  };
}
