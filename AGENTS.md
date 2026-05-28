# AGENTS.md

This project builds a Swagger/OpenAPI API Context MCP server.

Read these project rules before making changes:

- [Architecture Rules](rules/architecture.md)
- [MVP Scope Rules](rules/mvp-scope.md)
- [Implementation Rules](rules/implementation.md)

The authoritative product design is in:

- [Swagger MCP Design](docs/superpowers/specs/2026-05-21-swagger-mcp-design.md)

## Core Direction

- Store Swagger/OpenAPI documents in MySQL.
- Preserve the raw source document.
- Normalize key API context into relational tables.
- Expose read-only MCP tools for Claude, Codex, and other MCP clients.
- Do not implement RAG, embeddings, or vector search in the MVP.
- Keep database writes in CLI commands only.

## Current Stack

- TypeScript
- Node.js
- MySQL
- Prisma
- stdio MCP transport for the MVP

## Implementation Plan

- MVP implementation plan: [Swagger MCP MVP](docs/superpowers/plans/2026-05-21-swagger-mcp-mvp.md)
