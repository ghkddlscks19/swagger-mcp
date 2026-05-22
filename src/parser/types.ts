export type NormalizedSpecVersion = "openapi3" | "swagger2";

export interface NormalizedDocument {
  specVersion: NormalizedSpecVersion;
  title: string;
  version?: string;
  description?: string;
  endpoints: NormalizedEndpoint[];
  schemas: NormalizedSchema[];
}

export interface NormalizedEndpoint {
  method: string;
  path: string;
  operationId?: string;
  summary?: string;
  description?: string;
  tags: string[];
  deprecated: boolean;
  securitySummary?: string;
  parameters: NormalizedParameter[];
  requestBodies: NormalizedRequestBody[];
  responses: NormalizedResponse[];
}

export interface NormalizedParameter {
  name: string;
  in: string;
  required: boolean;
  schemaJson?: unknown;
  description?: string;
}

export interface NormalizedRequestBody {
  required: boolean;
  contentType: string;
  schemaName?: string;
  schemaJson?: unknown;
  description?: string;
}

export interface NormalizedResponse {
  statusCode: string;
  description?: string;
  contentType?: string;
  schemaName?: string;
  schemaJson?: unknown;
}

export interface NormalizedSchema {
  name: string;
  schemaJson: unknown;
  description?: string;
  properties: NormalizedSchemaProperty[];
}

export interface NormalizedSchemaProperty {
  name: string;
  type?: string;
  required: boolean;
  description?: string;
  schemaJson?: unknown;
}
