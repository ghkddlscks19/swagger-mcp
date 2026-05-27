import type { Prisma, PrismaClient } from "@prisma/client";
import type { NormalizedSchema } from "../parser/types.js";

type PrismaExecutor = PrismaClient | Prisma.TransactionClient;

export async function findSchemas(
  prisma: PrismaExecutor,
  input: { query: string; service?: string; limit?: number },
) {
  const query = input.query.trim();
  if (!query) return [];
  const limit = Math.min(Math.max(input.limit ?? 10, 1), 100);

  return prisma.apiSchema.findMany({
    where: {
      service: input.service ? { name: input.service } : undefined,
      OR: [
        { name: { contains: query } },
        { description: { contains: query } },
        { properties: { some: { name: { contains: query } } } },
      ],
    },
    include: {
      service: true,
      document: true,
      properties: true,
    },
    take: limit,
    orderBy: { name: "asc" },
  });
}

export async function replaceServiceSchemas(
  prisma: PrismaExecutor,
  input: { serviceId: string; documentId: string; schemas: NormalizedSchema[] },
) {
  await prisma.apiSchema.deleteMany({ where: { serviceId: input.serviceId } });

  for (const schema of input.schemas) {
    await prisma.apiSchema.create({
      data: {
        serviceId: input.serviceId,
        documentId: input.documentId,
        name: schema.name,
        schemaJson: schema.schemaJson as Prisma.InputJsonValue,
        description: schema.description ?? null,
        properties: {
          create: schema.properties.map((property) => ({
            name: property.name,
            type: property.type ?? null,
            required: property.required,
            description: property.description ?? null,
            schemaJson: toOptionalJson(property.schemaJson),
          })),
        },
      },
    });
  }
}

function toOptionalJson(value: unknown): Prisma.InputJsonValue | undefined {
  return value === undefined ? undefined : (value as Prisma.InputJsonValue);
}
