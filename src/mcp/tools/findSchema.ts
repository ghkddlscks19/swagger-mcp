import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { findSchemas } from "../../repositories/schemaRepository.js";

interface FindSchemaToolInput {
  query: string;
  service?: string;
  limit?: number;
}

export function createFindSchemaTool(prisma: PrismaClient) {
  return {
    name: "find_schema",
    description: "Find schemas by model name or property name.",
    inputSchema: {
      query: z.string(),
      service: z.string().optional(),
      limit: z.number().optional(),
    },
    async handler(input: FindSchemaToolInput) {
      return { schemas: await findSchemas(prisma, input) };
    },
  };
}
