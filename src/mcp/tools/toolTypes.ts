import type { PrismaClient } from "@prisma/client";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { ZodRawShapeCompat } from "@modelcontextprotocol/sdk/server/zod-compat.js";

export interface SwaggerMcpTool<Input extends object = Record<string, unknown>> {
  name: string;
  description: string;
  inputSchema: ZodRawShapeCompat;
  handler(input: Input): Promise<unknown>;
}

export type ToolPrismaClient = PrismaClient;

export function jsonToolResult(result: unknown): CallToolResult {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(result, null, 2),
      },
    ],
  };
}
