import { createHash } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import type { NormalizedEndpoint } from "../parser/types.js";

type PrismaExecutor = PrismaClient | Prisma.TransactionClient;

export type GetEndpointDetailInput =
  | { endpointId: string }
  | { service: string; method: string; path: string };

export async function listServiceEndpoints(
  prisma: PrismaExecutor,
  input: { service: string; tag?: string; method?: string },
) {
  const tag = input.tag?.trim();

  return prisma.apiEndpoint.findMany({
    where: {
      service: { name: input.service },
      method: input.method?.toUpperCase(),
      tags: tag ? { array_contains: tag } : undefined,
    },
    include: {
      service: true,
    },
    orderBy: [{ path: "asc" }, { method: "asc" }],
  });
}

export async function getEndpointDetail(
  prisma: PrismaExecutor,
  input: GetEndpointDetailInput,
) {
  if ("endpointId" in input) {
    if (!input.endpointId) return null;

    return prisma.apiEndpoint.findFirst({
      where: { id: input.endpointId },
      include: {
        service: true,
        document: true,
        parameters: true,
        requestBodies: true,
        responses: true,
      },
    });
  }

  if (!input.service || !input.method || !input.path) {
    return null;
  }

  return prisma.apiEndpoint.findFirst({
    where: {
      service: { name: input.service },
      method: input.method.toUpperCase(),
      path: input.path,
    },
    include: {
      service: true,
      document: true,
      parameters: true,
      requestBodies: true,
      responses: true,
    },
  });
}

export async function replaceServiceEndpoints(
  prisma: PrismaExecutor,
  input: { serviceId: string; documentId: string; endpoints: NormalizedEndpoint[] },
) {
  await prisma.apiEndpoint.deleteMany({ where: { serviceId: input.serviceId } });

  for (const endpoint of input.endpoints) {
    await prisma.apiEndpoint.create({
      data: {
        serviceId: input.serviceId,
        documentId: input.documentId,
        method: endpoint.method,
        path: endpoint.path,
        pathHash: hashPath(endpoint.path),
        operationId: endpoint.operationId ?? null,
        summary: endpoint.summary ?? null,
        description: endpoint.description ?? null,
        tags: endpoint.tags,
        deprecated: endpoint.deprecated,
        securitySummary: endpoint.securitySummary ?? null,
        parameters: {
          create: endpoint.parameters.map((parameter) => ({
            name: parameter.name,
            in: parameter.in,
            required: parameter.required,
            schemaJson: toOptionalJson(parameter.schemaJson),
            description: parameter.description ?? null,
          })),
        },
        requestBodies: {
          create: endpoint.requestBodies.map((body) => ({
            required: body.required,
            contentType: body.contentType,
            schemaName: body.schemaName ?? null,
            schemaJson: toOptionalJson(body.schemaJson),
            description: body.description ?? null,
          })),
        },
        responses: {
          create: endpoint.responses.map((response) => ({
            statusCode: response.statusCode,
            description: response.description ?? null,
            contentType: response.contentType ?? null,
            schemaName: response.schemaName ?? null,
            schemaJson: toOptionalJson(response.schemaJson),
          })),
        },
      },
    });
  }
}

function hashPath(path: string): string {
  return createHash("sha256").update(path).digest("hex");
}

function toOptionalJson(value: unknown): Prisma.InputJsonValue | undefined {
  return value === undefined ? undefined : (value as Prisma.InputJsonValue);
}
