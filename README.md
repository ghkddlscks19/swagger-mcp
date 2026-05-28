# Swagger MCP

Swagger MCP imports Swagger/OpenAPI documents into MySQL and exposes read-only MCP tools for API discovery.

## MVP Scope

- Import public Swagger/OpenAPI URLs.
- Import local Swagger/OpenAPI files.
- Preserve raw source documents.
- Store endpoint, parameter, request body, response, schema, and schema property context in MySQL.
- Expose read-only MCP tools over stdio.

This MVP does not use RAG, embeddings, or vector search.

## Setup

```bash
npm install
docker compose up -d mysql
cp .env.example .env
npm run prisma:generate
npm run prisma:migrate -- --name init
```

## Import a Document

```bash
npm run dev:cli -- import --service user --file tests/fixtures/openapi3-basic.json
```

## Run MCP Server

```bash
npm run dev:mcp
```

## Verification

```bash
npm run typecheck
npm test
```

To include DB-backed tests, run with `DATABASE_URL` in the test process:

```bash
DATABASE_URL=mysql://swagger_mcp:swagger_mcp@localhost:3307/swagger_mcp npm test
```
