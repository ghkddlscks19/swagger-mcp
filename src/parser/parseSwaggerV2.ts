import type {
  NormalizedDocument,
  NormalizedEndpoint,
  NormalizedParameter,
  NormalizedRequestBody,
  NormalizedResponse,
  NormalizedSchema,
  NormalizedSchemaProperty,
} from "./types.js";

const HTTP_METHODS = new Set(["get", "put", "post", "delete", "patch", "options", "head"]);

export function parseSwaggerV2(spec: any): NormalizedDocument {
  const endpoints: NormalizedEndpoint[] = [];

  for (const [path, pathItem] of Object.entries<any>(spec.paths ?? {})) {
    const pathParameters = Array.isArray(pathItem.parameters) ? pathItem.parameters : [];

    for (const [method, operation] of Object.entries<any>(pathItem)) {
      if (!HTTP_METHODS.has(method)) continue;

      const operationParameters = Array.isArray(operation.parameters) ? operation.parameters : [];
      const allParameters = [...pathParameters, ...operationParameters];
      const bodyParameters = allParameters.filter((parameter) => parameter.in === "body");
      const nonBodyParameters = allParameters.filter((parameter) => parameter.in !== "body");
      const requestContentTypes = normalizeMediaTypes(operation.consumes ?? spec.consumes);
      const responseContentTypes = normalizeMediaTypes(operation.produces ?? spec.produces);

      endpoints.push({
        method: method.toUpperCase(),
        path,
        operationId: operation.operationId,
        summary: operation.summary,
        description: operation.description,
        tags: Array.isArray(operation.tags) ? operation.tags : [],
        deprecated: Boolean(operation.deprecated),
        securitySummary: summarizeSecurity(operation.security ?? spec.security),
        parameters: nonBodyParameters.map(normalizeParameter),
        requestBodies: bodyParameters.flatMap((parameter) =>
          normalizeBodyParameter(parameter, requestContentTypes),
        ),
        responses: normalizeResponses(operation.responses, responseContentTypes),
      });
    }
  }

  return {
    specVersion: "swagger2",
    title: spec.info?.title ?? "Untitled API",
    version: spec.info?.version,
    description: spec.info?.description,
    endpoints,
    schemas: normalizeSchemas(spec.definitions ?? {}),
  };
}

function normalizeParameter(parameter: any): NormalizedParameter {
  return {
    name: parameter.name,
    in: parameter.in,
    required: Boolean(parameter.required),
    schemaJson: parameter.schema ?? parameter,
    description: parameter.description,
  };
}

function normalizeBodyParameter(parameter: any, contentTypes: string[]): NormalizedRequestBody[] {
  return contentTypes.map((contentType) => ({
    required: Boolean(parameter.required),
    contentType,
    schemaName: extractSchemaName(parameter.schema),
    schemaJson: parameter.schema,
    description: parameter.description,
  }));
}

function normalizeResponses(responses: any, contentTypes: string[]): NormalizedResponse[] {
  return Object.entries<any>(responses ?? {}).flatMap(([statusCode, response]) => {
    if (!response.schema) {
      return [{ statusCode, description: response.description }];
    }

    return contentTypes.map((contentType) => ({
      statusCode,
      description: response.description,
      contentType,
      schemaName: extractSchemaName(response.schema),
      schemaJson: response.schema,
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

function normalizeMediaTypes(mediaTypes: any): string[] {
  if (!Array.isArray(mediaTypes) || mediaTypes.length === 0) {
    return ["application/json"];
  }

  return mediaTypes;
}
