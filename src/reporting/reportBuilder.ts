import type { ExorcismManifest } from "../analysis/manifestSchema.js";
import type { IsolationStatus } from "../isolation/containerRunner.js";
import type { RecipeResult } from "../migration/recipes.js";

export function formatRemediationReport(params: {
  manifest: ExorcismManifest;
  recipe: RecipeResult;
  isolation: IsolationStatus;
  dryRun: boolean;
}): string {
  const { manifest, recipe, isolation, dryRun } = params;
  const lines: string[] = [
    `# PulseCrypt Crew Exorcist Report`,
    ``,
    `- **Source Project:** ${manifest.sourceProject}`,
    `- **Target Package:** ${manifest.targetPackage.name} (${manifest.targetPackage.resolvedVersion ?? manifest.targetPackage.declaredRange ?? "unpinned"})`,
    `- **Risk Score / Category:** ${manifest.targetPackage.riskScore}/100 (${manifest.targetPackage.category})`,
    `- **Recipe Applied:** \`${recipe.recipeId}\` -> ${recipe.replacement}`,
    `- **Mode:** ${dryRun ? "Dry-run preview (no files modified)" : "Applied to workspace"}`,
    `- **Runtime Verification Status:** ${isolation.runtimeVerificationStatus}`,
    `- **Isolation Detail:** ${isolation.detail}`,
    ``,
    `## Generated File Diffs (${recipe.patches.length})`,
    ``,
  ];

  if (recipe.patches.length === 0) {
    lines.push("No matching source patterns modified in target directory.");
  } else {
    for (const patch of recipe.patches) {
      lines.push(`### ${patch.relativePath}`, "", "```diff", patch.unifiedDiff, "```", "");
    }
  }

  lines.push("## Known Migration Limitations", "");
  for (const lim of recipe.limitations) {
    lines.push(`- ${lim}`);
  }

  return lines.join("\n");
}
