import { createHash } from "node:crypto";
import { SpecVersion } from "@prisma/client";
import type { SourceType } from "@prisma/client";
import { prisma } from "../db/prisma.js";
import { normalizeDocument } from "../parser/normalizeDocument.js";
import { createDocument, findLatestDocumentForSource } from "../repositories/documentRepository.js";
import { replaceServiceEndpoints } from "../repositories/endpointRepository.js";
import { replaceServiceSchemas } from "../repositories/schemaRepository.js";
import { findServiceByName, upsertService } from "../repositories/serviceRepository.js";
import { hashJson } from "../shared/hash.js";

export interface ImportSwaggerDocumentInput {
  spec: unknown;
  sourceType: SourceType;
  sourceLocation: string;
  serviceName?: string;
}

export interface ImportSwaggerDocumentResult {
  status: "imported" | "unchanged";
  serviceName: string;
  endpointCount: number;
  schemaCount: number;
  contentHash: string;
}

export async function importSwaggerDocument(
  input: ImportSwaggerDocumentInput,
): Promise<ImportSwaggerDocumentResult> {
  const normalized = normalizeDocument(input.spec);
  const serviceName = input.serviceName ?? createServiceName(normalized.title);
  const contentHash = hashJson(input.spec);

  return prisma.$transaction(async (tx) => {
    const existingService = await findServiceByName(tx, serviceName);

    if (existingService) {
      const latest = await findLatestDocumentForSource(tx, {
        serviceId: existingService.id,
        sourceType: input.sourceType,
        sourceLocation: input.sourceLocation,
      });

      if (latest?.contentHash === contentHash) {
        return {
          status: "unchanged",
          serviceName,
          endpointCount: normalized.endpoints.length,
          schemaCount: normalized.schemas.length,
          contentHash,
        };
      }
    }

    const service = await upsertService(tx, {
      name: serviceName,
      displayName: normalized.title,
      description: normalized.description,
    });

    const document = await createDocument(tx, {
      serviceId: service.id,
      sourceType: input.sourceType,
      sourceLocation: input.sourceLocation,
      specVersion: toPrismaSpecVersion(normalized.specVersion),
      title: normalized.title,
      version: normalized.version,
      rawSpecJson: input.spec,
      contentHash,
    });

    await replaceServiceEndpoints(tx, {
      serviceId: service.id,
      documentId: document.id,
      endpoints: normalized.endpoints,
    });

    await replaceServiceSchemas(tx, {
      serviceId: service.id,
      documentId: document.id,
      schemas: normalized.schemas,
    });

    return {
      status: "imported",
      serviceName,
      endpointCount: normalized.endpoints.length,
      schemaCount: normalized.schemas.length,
      contentHash,
    };
  });
}

function createServiceName(title: string): string {
  return `${slugify(title)}-${hashTitle(title)}`;
}

function slugify(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return slug || "api";
}

function hashTitle(title: string): string {
  return createHash("sha256").update(title).digest("hex").slice(0, 8);
}

function toPrismaSpecVersion(specVersion: string): SpecVersion {
  if (specVersion === "openapi3") return SpecVersion.OPENAPI3;
  if (specVersion === "swagger2") return SpecVersion.SWAGGER2;
  throw new Error(`Unsupported spec version: ${specVersion}`);
}
