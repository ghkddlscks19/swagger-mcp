import type { Prisma, PrismaClient } from "@prisma/client";

type PrismaExecutor = PrismaClient | Prisma.TransactionClient;

export interface SearchApisInput {
  query: string;
  service?: string;
  limit?: number;
}

export async function searchApis(prisma: PrismaExecutor, input: SearchApisInput) {
  const query = input.query.trim();
  if (!query) return [];
  const limit = Math.min(Math.max(input.limit ?? 10, 1), 100);

  const endpoints = await prisma.apiEndpoint.findMany({
    where: {
      service: input.service ? { name: input.service } : undefined,
      OR: [
        { method: { contains: query } },
        { path: { contains: query } },
        { operationId: { contains: query } },
        { summary: { contains: query } },
        { description: { contains: query } },
        { requestBodies: { some: { schemaName: { contains: query } } } },
        { responses: { some: { schemaName: { contains: query } } } },
      ],
    },
    include: {
      service: true,
      requestBodies: true,
      responses: true,
    },
    take: limit,
    orderBy: [{ path: "asc" }, { method: "asc" }],
  });

  return endpoints.map((endpoint) => ({
    id: endpoint.id,
    service: endpoint.service.name,
    serviceDisplayName: endpoint.service.displayName,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    summary: endpoint.summary,
    description: endpoint.description,
    tags: endpoint.tags,
    deprecated: endpoint.deprecated,
    requestBodySchemas: endpoint.requestBodies
      .map((body) => body.schemaName)
      .filter((schemaName) => schemaName !== null),
    responseSchemas: endpoint.responses
      .map((response) => response.schemaName)
      .filter((schemaName) => schemaName !== null),
  }));
}
