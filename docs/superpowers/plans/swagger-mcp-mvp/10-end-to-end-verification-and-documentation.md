# Task 10: End-to-End Verification and Documentation

Parent plan: [Swagger MCP MVP](../2026-05-21-swagger-mcp-mvp.md)

**Files:**
- Create: `README.md`
- Modify: `AGENTS.md`

- [ ] **Step 1: Create README**

Create `README.md`:

````md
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
````

- [ ] **Step 2: Update AGENTS.md implementation status**

Append this section to `AGENTS.md` after `## Current Stack`:

```md

## Implementation Plan

- MVP implementation plan: [Swagger MCP MVP](docs/superpowers/plans/2026-05-21-swagger-mcp-mvp.md)
```

- [ ] **Step 3: Run full verification**

Run:

```bash
npm run typecheck
npm test
```

Expected: PASS.

- [ ] **Step 4: Optional local import smoke test**

Run only when MySQL is configured:

```bash
npm run dev:cli -- import --service user --file tests/fixtures/openapi3-basic.json
```

Expected:

```text
Import imported: service=user endpoints=2 schemas=2
```

- [ ] **Step 5: Commit**

```bash
git add README.md AGENTS.md docs/superpowers/plans/2026-05-21-swagger-mcp-mvp.md
git commit -m "docs: add mvp implementation plan"
```

---
