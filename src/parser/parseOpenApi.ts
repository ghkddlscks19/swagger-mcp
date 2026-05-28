import type {
  NormalizedDocument,
  NormalizedEndpoint,
  NormalizedParameter,
  NormalizedRequestBody,
  NormalizedResponse,
  NormalizedSchema,
  NormalizedSchemaProperty,
} from "./types.js";

const HTTP_METHODS = new Set(["get", "put", "post", "delete", "patch", "options", "head", "trace"]);

export function parseOpenApi(spec: any): NormalizedDocument {
  const endpoints: NormalizedEndpoint[] = [];

  for (const [path, pathItem] of Object.entries<any>(spec.paths ?? {})) {
    const pathParameters = Array.isArray(pathItem.parameters) ? pathItem.parameters : [];

    for (const [method, operation] of Object.entries<any>(pathItem)) {
      if (!HTTP_METHODS.has(method)) continue;

      const operationParameters = Array.isArray(operation.parameters) ? operation.parameters : [];
      endpoints.push({
        method: method.toUpperCase(),
        path,
        operationId: operation.operationId,
        summary: operation.summary,
        description: operation.description,
        tags: Array.isArray(operation.tags) ? operation.tags : [],
        deprecated: Boolean(operation.deprecated),
        securitySummary: summarizeSecurity(operation.security ?? spec.security),
        parameters: [...pathParameters, ...operationParameters].map(normalizeParameter),
        requestBodies: normalizeRequestBody(operation.requestBody),
        responses: normalizeResponses(operation.responses),
      });
    }
  }

  return {
    specVersion: "openapi3",
    title: spec.info?.title ?? "Untitled API",
    version: spec.info?.version,
    description: spec.info?.description,
    endpoints,
    schemas: normalizeSchemas(spec.components?.schemas ?? {}),
  };
}

function normalizeParameter(parameter: any): NormalizedParameter {
  return {
    name: parameter.name,
    in: parameter.in,
    required: Boolean(parameter.required),
    schemaJson: parameter.schema,
    description: parameter.description,
  };
}

function normalizeRequestBody(requestBody: any): NormalizedRequestBody[] {
  if (!requestBody?.content) return [];

  return Object.entries<any>(requestBody.content).map(([contentType, mediaType]) => ({
    required: Boolean(requestBody.required),
    contentType,
    schemaName: extractSchemaName(mediaType.schema),
    schemaJson: mediaType.schema,
    description: requestBody.description,
  }));
}

function normalizeResponses(responses: any): NormalizedResponse[] {
  return Object.entries<any>(responses ?? {}).flatMap(([statusCode, response]) => {
    if (!response.content) {
      return [{ statusCode, description: response.description }];
    }

    return Object.entries<any>(response.content).map(([contentType, mediaType]) => ({
      statusCode,
      description: response.description,
      contentType,
      schemaName: extractSchemaName(mediaType.schema),
      schemaJson: mediaType.schema,
    }));
  });
}

function normalizeSchemas(schemas: Record<string, any>): NormalizedSchema[] {
  return Object.entries(schemas).map(([name, schema]) => ({
    name,
    schemaJson: schema,
    description: schema.description,
    properties: normalizeSchemaProperties(schema),
  }));
}

function normalizeSchemaProperties(schema: any): NormalizedSchemaProperty[] {
  const required = new Set(Array.isArray(schema.required) ? schema.required : []);

  return Object.entries<any>(schema.properties ?? {}).map(([name, property]) => ({
    name,
    type: property.type,
    required: required.has(name),
    description: property.description,
    schemaJson: property,
  }));
}

function extractSchemaName(schema: any): string | undefined {
  const ref = schema?.$ref;
  return typeof ref === "string" ? ref.split("/").at(-1) : undefined;
}

function summarizeSecurity(security: any): string | undefined {
  if (!Array.isArray(security) || security.length === 0) return undefined;
  return JSON.stringify(security);
}
