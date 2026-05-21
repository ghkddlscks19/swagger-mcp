# Swagger MCP Design

Date: 2026-05-21

## Goal

Build a Swagger/OpenAPI API Context MCP server. The server imports Swagger/OpenAPI documents into MySQL, preserves the original source document, stores key API context in structured tables, and exposes read-only MCP tools so Claude, Codex, and other MCP clients can explore API documentation reliably.

The first version starts without RAG, embeddings, vector search, or automatic LLM document crawling.

## Non-Goals

- Do not implement RAG or semantic vector search in the MVP.
- Do not let MCP tools modify the database in the MVP.
- Do not support Markdown, Postman, GraphQL, gRPC, AsyncAPI, or WSDL in the MVP.
- Do not implement scheduled synchronization, API diff reports, or rollback in the MVP.
- Do not store authentication tokens or manage login sessions in the MVP.

## Technology Stack

- Runtime: Node.js
- Language: TypeScript
- Database: MySQL
- ORM and migrations: Prisma
- MCP transport: stdio for the MVP
- Search: MySQL text search using structured fields
- Import inputs: Swagger/OpenAPI URL and local file

The architecture should keep MCP transport separate from service logic so HTTP/SSE transport can be added later without rewriting parser, importer, repository, or tool behavior.

## Architecture

```text
Swagger URL/File
  -> Import CLI
  -> Swagger/OpenAPI Parser
  -> Prisma/MySQL
  -> Read-only MCP Tools
  -> Claude/Codex
```

The LLM client should not read or interpret the entire Swagger document directly. It should call MCP tools that return focused, structured API context from MySQL. The raw Swagger/OpenAPI document is still stored for traceability, reprocessing, and parser edge cases.

## Project Structure

```text
swagger-mcp/
  prisma/
    schema.prisma
    migrations/

  src/
    cli/
      index.ts
      commands/
        importSwagger.ts

    config/
      env.ts

    db/
      prisma.ts

    importer/
      loadSwagger.ts
      importSwaggerDocument.ts

    parser/
      parseOpenApi.ts
      parseSwaggerV2.ts
      normalizeDocument.ts
      types.ts

    repositories/
      serviceRepository.ts
      documentRepository.ts
      endpointRepository.ts
      schemaRepository.ts

    mcp/
      server.ts
      tools/
        listServices.ts
        listServiceEndpoints.ts
        searchApis.ts
        getApiEndpoint.ts
        findSchema.ts
        suggestApiFlow.ts

    search/
      apiSearch.ts

    shared/
      errors.ts
      logger.ts

  tests/
    fixtures/
      openapi3-basic.json
      swagger2-basic.json
    parser/
    importer/
    mcp/
```

## Module Boundaries

- `src/parser` is pure parsing and normalization logic. It must not access the database or MCP SDK.
- `src/importer` coordinates loading, parsing, hashing, and persistence.
- `src/repositories` owns Prisma queries.
- `src/search` owns MySQL text search behavior.
- `src/mcp/tools` adapts repository/search results into MCP tool responses.
- `src/cli` is the only MVP path that can change database contents.

## Data Model

The MVP uses structured storage for common API discovery needs and keeps JSON fields for complex OpenAPI details that should not be over-modeled too early.

```text
ApiService
- id
- name
- displayName
- description
- createdAt
- updatedAt

ApiDocument
- id
- serviceId
- sourceType        // url | file
- sourceLocation
- specVersion       // openapi3 | swagger2
- title
- version
- rawSpecJson
- importedAt
- contentHash

ApiEndpoint
- id
- serviceId
- documentId
- method
- path
- operationId
- summary
- description
- tags
- deprecated
- securitySummary

ApiParameter
- id
- endpointId
- name
- in               // path | query | header | cookie | body for swagger2
- required
- schemaJson
- description

ApiRequestBody
- id
- endpointId
- required
- contentType
- schemaName
- schemaJson
- description

ApiResponse
- id
- endpointId
- statusCode
- description
- contentType
- schemaName
- schemaJson

ApiSchema
- id
- serviceId
- documentId
- name
- schemaJson
- description

ApiSchemaProperty
- id
- schemaId
- name
- type
- required
- description
- schemaJson
```

`schemaJson` preserves nested details such as `$ref`, `oneOf`, `anyOf`, `allOf`, inline schemas, examples, and vendor extensions. The MVP should not attempt to fully interpret every OpenAPI edge case.

## Import Flow

The MVP import path is CLI-first.

```bash
swagger-mcp import --service billing --url https://api.example.com/v3/api-docs
swagger-mcp import --file ./openapi.yaml
```

Flow:

```text
CLI command
  -> load Swagger/OpenAPI from URL or file
  -> parse JSON/YAML
  -> detect OpenAPI 3.x or Swagger 2.0
  -> normalize into internal model
  -> compute content hash
  -> upsert ApiService
  -> create ApiDocument import record
  -> replace latest normalized records for the service
  -> print import summary
```

Import policy:

- A service name provided by the user takes precedence.
- If no service name is provided, derive it from `info.title`.
- If the latest document for the same service and source has the same content hash, report "no changes" and avoid rewriting normalized data.
- If the content hash changed, preserve the new raw document and update the latest normalized API context.
- MCP tools read the latest imported API context.

Authentication policy:

- MVP supports public URLs and local files.
- For authenticated Swagger URLs, users can download the document and import the local file.
- A future version can add a generic `--header "Name: Value"` option.
- Token storage, cookie/session management, and login flows are out of scope for the MVP.

## MCP Tools

All MVP MCP tools are read-only.

### `list_services`

Returns registered services, display names, versions, endpoint counts, and last import timestamps.

### `list_service_endpoints`

Returns endpoint summaries for a service, optionally filtered by tag and method.

### `search_apis`

Searches endpoints using MySQL text search over structured fields such as service name, tag, method, path, operation id, summary, description, and schema name.

### `get_api_endpoint`

Returns detailed endpoint context by endpoint id or by service, method, and path. The response includes parameters, request bodies, responses, related schemas, security summary, and deprecation status.

### `find_schema`

Searches schema names and property names. The response includes schema details and endpoint candidates that use the schema in requests or responses.

### `suggest_api_flow`

Returns related endpoint candidates for a user goal. The MVP should not claim to infer a guaranteed execution sequence. It should provide candidate endpoints and enough context for Claude/Codex to reason about integration steps.

## MCP Write Restrictions

The MVP MCP server must not expose tools that modify database state.

Forbidden in MCP for MVP:

- Import Swagger URL/file.
- Delete, rename, or refresh services.
- Modify endpoints, schemas, or document records.
- Run Prisma migrations.
- Fetch external Swagger URLs.

Database-changing operations belong to the CLI in the MVP.

## Testing Strategy

Parser tests:

- OpenAPI 3.x fixture.
- Swagger 2.0 fixture.
- Path, query, and header parameters.
- Request body parsing.
- Response schema parsing.
- Component/schema extraction.
- Tags and deprecated endpoints.

Importer tests:

- New service import.
- Raw spec preservation.
- Content hash no-change behavior.
- Changed document import.
- Latest normalized context update.

MCP tool tests:

- `list_services` returns registered services.
- `list_service_endpoints` filters by service, tag, and method.
- `search_apis` finds endpoints by path, summary, tag, and schema name.
- `get_api_endpoint` includes parameters, requests, responses, and related schemas.
- `find_schema` finds schemas and properties.
- `suggest_api_flow` returns relevant endpoint candidates without pretending to be a full planner.

## MVP Success Criteria

1. Import Swagger/OpenAPI from a public URL or local file.
2. Store the raw source document in MySQL.
3. Store endpoint, parameter, request body, response, schema, and schema property context in structured tables.
4. Let Claude/Codex query registered services and endpoints through read-only MCP tools.
5. Let clients retrieve request/response/schema details for a specific endpoint.
6. Let clients search schema names and property names.
7. Provide useful API search without RAG, embeddings, or vector search.
8. Keep database writes limited to CLI commands.

## Future Extensions

- Generic import headers for authenticated Swagger URLs.
- HTTP/SSE MCP transport.
- Scheduled import refresh.
- API diff reports between imported documents.
- Document quality checks.
- Markdown and Postman collection support.
- Semantic search or RAG after the structured MVP is working.
