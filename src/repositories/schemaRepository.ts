import type { Prisma, PrismaClient } from "@prisma/client";
import type { NormalizedSchema } from "../parser/types.js";

type PrismaExecutor = PrismaClient | Prisma.TransactionClient;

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
