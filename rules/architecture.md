# Architecture Rules

## Boundaries

- `src/parser` must not access the database, Prisma, MCP SDK, filesystem, or network.
- `src/importer` coordinates loading, parsing, hashing, and persistence.
- `src/repositories` owns Prisma queries.
- `src/search` owns MySQL text search behavior.
- `src/mcp/tools` adapts repository/search results into MCP tool responses.
- `src/cli` is the only MVP path that can change database contents.

## Data Direction

The main data flow is:

```text
Swagger URL/File
  -> Import CLI
  -> Swagger/OpenAPI Parser
  -> Prisma/MySQL
  -> Read-only MCP Tools
  -> Claude/Codex
```

LLM clients should not read or interpret the entire Swagger document directly. MCP tools should return focused, structured API context from MySQL.

## Storage Policy

- Preserve the raw Swagger/OpenAPI document in `ApiDocument.rawSpecJson`.
- Normalize common API discovery fields into relational tables.
- Keep complex schema details in JSON fields when fully modeling them would overcomplicate the MVP.
- Do not discard `$ref`, `oneOf`, `anyOf`, `allOf`, inline schemas, examples, or vendor extensions; keep them in JSON fields if they are not otherwise modeled.

