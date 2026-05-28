import { parseOpenApi } from "./parseOpenApi.js";
import { parseSwaggerV2 } from "./parseSwaggerV2.js";
import type { NormalizedDocument } from "./types.js";

export function normalizeDocument(spec: any): NormalizedDocument {
  if (typeof spec?.openapi === "string" && spec.openapi.startsWith("3.")) {
    return parseOpenApi(spec);
  }

  if (spec?.swagger === "2.0") {
    return parseSwaggerV2(spec);
  }

  throw new Error("Unsupported Swagger/OpenAPI document");
}
