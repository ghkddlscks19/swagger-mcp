# Swagger MCP MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first Swagger/OpenAPI API Context MCP server that imports Swagger/OpenAPI documents into MySQL and exposes read-only MCP tools for API discovery.

**Architecture:** The CLI is the only MVP write path: it loads a Swagger/OpenAPI URL or file, parses it, hashes it, and stores raw plus normalized API context through Prisma. The MCP stdio server is read-only and returns focused structured data from repositories/search rather than exposing raw full specs to LLM clients.

**Tech Stack:** TypeScript, Node.js, Prisma, MySQL, MCP TypeScript SDK, Vitest, tsx, yaml.

---

## File Map

### Project Setup

- Create `package.json`: scripts, dependencies, package entry points.
- Create `tsconfig.json`: strict TypeScript config.
- Create `.gitignore`: Node, Prisma, env, and coverage ignores.
- Create `.env.example`: documents required database configuration.
- Create `vitest.config.ts`: test runner config.

### Prisma and Database

- Create `prisma/schema.prisma`: MySQL datasource, Prisma client generator, API context models.
- Create `src/db/prisma.ts`: singleton Prisma client.

### Shared Types and Utilities

- Create `src/parser/types.ts`: normalized parser output types shared by parser/importer/tests.
- Create `src/shared/errors.ts`: typed application errors.
- Create `src/shared/hash.ts`: stable JSON hashing for import deduplication.
- Create `src/shared/logger.ts`: small console logger wrapper.
- Create `src/config/env.ts`: environment parsing.

### Parser

- Create `src/parser/normalizeDocument.ts`: detects OpenAPI 3.x versus Swagger 2.0 and dispatches parsing.
- Create `src/parser/parseOpenApi.ts`: OpenAPI 3.x parser.
- Create `src/parser/parseSwaggerV2.ts`: Swagger 2.0 parser.
- Create fixtures:
  - `tests/fixtures/openapi3-basic.json`
  - `tests/fixtures/swagger2-basic.json`
- Create parser tests:
  - `tests/parser/normalizeDocument.test.ts`
  - `tests/parser/parseOpenApi.test.ts`
  - `tests/parser/parseSwaggerV2.test.ts`

### Importer and CLI

- Create `src/importer/loadSwagger.ts`: load from URL or local file and parse JSON/YAML.
- Create `src/importer/importSwaggerDocument.ts`: import orchestration and persistence.
- Create `src/repositories/serviceRepository.ts`: service queries.
- Create `src/repositories/documentRepository.ts`: document queries.
- Create `src/repositories/endpointRepository.ts`: endpoint/detail queries and replacement.
- Create `src/repositories/schemaRepository.ts`: schema queries and replacement.
- Create `src/cli/index.ts`: CLI entry point.
- Create `src/cli/commands/importSwagger.ts`: import command.

### Search and MCP

- Create `src/search/apiSearch.ts`: MySQL-backed text search using Prisma queries.
- Create `src/mcp/server.ts`: stdio MCP server registration.
- Create MCP tool files:
  - `src/mcp/tools/listServices.ts`
  - `src/mcp/tools/listServiceEndpoints.ts`
  - `src/mcp/tools/searchApis.ts`
  - `src/mcp/tools/getApiEndpoint.ts`
  - `src/mcp/tools/findSchema.ts`
  - `src/mcp/tools/suggestApiFlow.ts`
- Create MCP tests:
  - `tests/mcp/tools.test.ts`

---

## Subagent Task Files

Use one fresh subagent per task when running subagent-driven development. Each task file is self-contained enough for the worker assigned to that implementation slice.

- [ ] [Task 1: Project Tooling Skeleton](swagger-mcp-mvp/01-project-tooling-skeleton.md)
- [ ] [Task 2: Prisma Schema and Database Client](swagger-mcp-mvp/02-prisma-schema-and-database-client.md)
- [ ] [Task 3: Parser Types, Fixtures, and OpenAPI 3 Parser](swagger-mcp-mvp/03-parser-types-fixtures-and-openapi-3-parser.md)
- [ ] [Task 4: Swagger 2 Parser and Spec Detection](swagger-mcp-mvp/04-swagger-2-parser-and-spec-detection.md)
- [ ] [Task 5: Swagger Loader and Hashing](swagger-mcp-mvp/05-swagger-loader-and-hashing.md)
- [ ] [Task 6: Repository Persistence for Imports](swagger-mcp-mvp/06-repository-persistence-for-imports.md)
- [ ] [Task 7: CLI Import Command](swagger-mcp-mvp/07-cli-import-command.md)
- [ ] [Task 8: Repository Read APIs and Search](swagger-mcp-mvp/08-repository-read-apis-and-search.md)
- [ ] [Task 9: Read-Only MCP Tools](swagger-mcp-mvp/09-read-only-mcp-tools.md)
- [ ] [Task 10: End-to-End Verification and Documentation](swagger-mcp-mvp/10-end-to-end-verification-and-documentation.md)
- [ ] [Self-Review](swagger-mcp-mvp/self-review.md)

## Execution Guidance

1. Assign exactly one task file to a worker at a time.
2. Ask the worker to edit only the files listed in that task unless a compile/test failure requires a directly related adjustment.
3. After each task, review the diff, run the verification commands listed in the task, and commit before starting the next task.
4. Keep MCP write tools out of scope for this MVP.
