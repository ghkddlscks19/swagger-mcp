# MVP Scope Rules

## Included

- Import public Swagger/OpenAPI URLs.
- Import local Swagger/OpenAPI files.
- Support OpenAPI 3.x and Swagger 2.0.
- Use MySQL and Prisma.
- Provide stdio MCP transport.
- Provide read-only MCP tools:
  - `list_services`
  - `list_service_endpoints`
  - `search_apis`
  - `get_api_endpoint`
  - `find_schema`
  - `suggest_api_flow`

## Excluded

- RAG.
- Embeddings.
- Vector search.
- Markdown document ingestion.
- Postman collection ingestion.
- GraphQL, gRPC, AsyncAPI, WSDL, or SDK ingestion.
- Scheduled synchronization.
- API diff reports.
- API quality scoring.
- Token storage.
- Cookie or session management.
- Login flows for protected Swagger URLs.
- MCP tools that modify the database.

## Authenticated Swagger URLs

For the MVP, users should download authenticated Swagger/OpenAPI documents manually and import them as local files.

A future version may add a generic CLI option:

```bash
swagger-mcp import --url https://internal.example.com/v3/api-docs --header "Authorization: Bearer ..."
```

Do not add token storage or browser login automation without an explicit design update.

