import { z } from "zod";

export const ExorcismManifestSchema = z.object({
  schemaVersion: z.literal("1.0"),
  generatedAt: z.string().min(1),
  sourceProject: z.string().min(1),
  targetPackage: z.object({
    name: z.string().min(1).max(214),
    declaredRange: z.string().nullable().optional(),
    resolvedVersion: z.string().nullable().optional(),
    latestVersion: z.string().nullable().optional(),
    riskScore: z.number().min(0).max(100),
    category: z.string().min(1),
  }),
  recommendedRecipe: z.string().min(1),
  targetReplacement: z.string().nullable().optional(),
});

export type ExorcismManifest = z.infer<typeof ExorcismManifestSchema>;

export function parseExorcismManifest(rawJson: string): ExorcismManifest {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Invalid JSON in Exorcism Manifest file.");
  }
  return ExorcismManifestSchema.parse(parsed);
}
