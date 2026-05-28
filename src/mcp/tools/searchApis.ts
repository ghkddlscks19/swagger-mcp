import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { searchApis } from "../../search/apiSearch.js";

interface SearchApisToolInput {
  query: string;
  service?: string;
  limit?: number;
}

export function createSearchApisTool(prisma: PrismaClient) {
  return {
    name: "search_apis",
    description: "Search imported API endpoints using structured database fields.",
    inputSchema: {
      query: z.string(),
      service: z.string().optional(),
      limit: z.number().optional(),
    },
    async handler(input: SearchApisToolInput) {
      return { endpoints: await searchApis(prisma, input) };
    },
  };
}
