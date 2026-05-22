import type { Prisma, PrismaClient, SourceType, SpecVersion } from "@prisma/client";

type PrismaExecutor = PrismaClient | Prisma.TransactionClient;

export async function findLatestDocumentForSource(
  prisma: PrismaExecutor,
  input: { serviceId: string; sourceType: SourceType; sourceLocation: string },
) {
  return prisma.apiDocument.findFirst({
    where: {
      serviceId: input.serviceId,
      sourceType: input.sourceType,
      sourceLocation: input.sourceLocation,
    },
    orderBy: { importedAt: "desc" },
  });
}

export async function createDocument(
  prisma: PrismaExecutor,
  input: {
    serviceId: string;
    sourceType: SourceType;
    sourceLocation: string;
    specVersion: SpecVersion;
    title: string;
    version?: string;
    rawSpecJson: unknown;
    contentHash: string;
  },
) {
  return prisma.apiDocument.create({
    data: {
      serviceId: input.serviceId,
      sourceType: input.sourceType,
      sourceLocation: input.sourceLocation,
      specVersion: input.specVersion,
      title: input.title,
      version: input.version ?? null,
      rawSpecJson: input.rawSpecJson as Prisma.InputJsonValue,
      contentHash: input.contentHash,
    },
  });
}
