# Implementation Rules

## Simplicity

- Prefer explicit models over generic document chunks.
- Do not add abstractions before there are at least two real call sites.
- Do not support extra document formats until Swagger/OpenAPI import, storage, and MCP lookup are working.
- Keep parser behavior deterministic and fixture-tested.

## Prisma

- Update `prisma/schema.prisma` and migrations together.
- Keep Prisma access inside repository modules.
- Do not query Prisma directly from MCP tools unless the repository boundary is clearly unnecessary for a tiny read.
- Use content hashes to avoid rewriting unchanged imports.

## Parser

- Parser functions should accept parsed JSON objects and return internal normalized models.
- Parser functions should not perform database writes.
- Preserve unmodeled schema details in JSON fields.
- Do not try to fully resolve every OpenAPI edge case in the MVP.

## MCP

- MCP tools are read-only in the MVP.
- MCP tools should return structured JSON-like results, not large raw documents.
- `suggest_api_flow` should return candidate endpoints and rationale, not claim to produce a guaranteed integration plan.
- Do not add MCP import, delete, refresh, rename, or migration tools in the MVP.

## Tests

- Add parser fixtures before implementing non-trivial parser behavior.
- Cover importer behavior for new imports, unchanged imports, and changed imports.
- Cover MCP tool behavior with seeded fixture data.
- Verify that MCP tools do not mutate database state.

