import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { parseExorcismManifest } from "../analysis/manifestSchema.js";
import { checkContainerIsolation } from "../isolation/containerRunner.js";
import { applyMigrationRecipe } from "../migration/recipes.js";

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export function handleMcpRequest(req: JsonRpcRequest) {
  if (req.method === "initialize") {
    return {
      jsonrpc: "2.0" as const,
      id: req.id ?? null,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "pulsecrypt-crew-exorcist", version: "0.1.0" },
      },
    };
  }

  if (req.method === "tools/list") {
    return {
      jsonrpc: "2.0" as const,
      id: req.id ?? null,
      result: {
        tools: [
          {
            name: "check_container_isolation",
            description: "Inspect whether Docker isolation is active before running dependency tests.",
            inputSchema: { type: "object", properties: {}, additionalProperties: false },
          },
          {
            name: "plan_dependency_exorcism",
            description: "Validate an Exorcism Manifest and generate dry-run static migration diffs.",
            inputSchema: {
              type: "object",
              properties: {
                manifestJson: { type: "string" },
                targetDir: { type: "string" },
              },
              required: ["manifestJson", "targetDir"],
            },
          },
        ],
      },
    };
  }

  if (req.method === "tools/call") {
    const name = String(req.params?.name ?? "");
    const args = (req.params?.arguments ?? {}) as Record<string, unknown>;

    if (name === "check_container_isolation") {
      const isolation = checkContainerIsolation();
      return {
        jsonrpc: "2.0" as const,
        id: req.id ?? null,
        result: { content: [{ type: "text", text: JSON.stringify(isolation) }] },
      };
    }

    if (name === "plan_dependency_exorcism") {
      try {
        const manifest = parseExorcismManifest(String(args.manifestJson ?? ""));
        const targetDir = path.resolve(String(args.targetDir ?? "."));
        const isolation = checkContainerIsolation();
        const recipe = applyMigrationRecipe(targetDir, manifest.targetPackage.name, false);
        return {
          jsonrpc: "2.0" as const,
          id: req.id ?? null,
          result: {
            content: [{ type: "text", text: JSON.stringify({ manifest, isolation, recipe }) }],
          },
        };
      } catch (err) {
        return {
          jsonrpc: "2.0" as const,
          id: req.id ?? null,
          result: {
            isError: true,
            content: [
              {
                type: "text",
                text: err instanceof Error ? err.message : "Failed to plan exorcism.",
              },
            ],
          },
        };
      }
    }
  }

  return {
    jsonrpc: "2.0" as const,
    id: req.id ?? null,
    error: { code: -32601, message: `Method not found: ${req.method}` },
  };
}

if (process.argv[1] && fs.existsSync(process.argv[1]) && process.argv[1].endsWith("server.ts")) {
  const rl = readline.createInterface({ input: process.stdin });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const parsed = JSON.parse(trimmed) as JsonRpcRequest;
      const out = handleMcpRequest(parsed);
      process.stdout.write(`${JSON.stringify(out)}\n`);
    } catch {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } })}\n`
      );
    }
  });
}
