# Task 2: Prisma Schema and Database Client

Parent plan: [Swagger MCP MVP](../2026-05-21-swagger-mcp-mvp.md)

**Files:**
- Create: `prisma/schema.prisma`
- Create: `src/db/prisma.ts`
- Create: `src/config/env.ts`

- [ ] **Step 1: Write Prisma schema**

Create `prisma/schema.prisma`:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

model ApiService {
  id          String        @id @default(cuid())
  name        String        @unique
  displayName String
  description String?       @db.Text
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt
  documents   ApiDocument[]
  endpoints   ApiEndpoint[]
  schemas     ApiSchema[]
}

model ApiDocument {
  id             String        @id @default(cuid())
  serviceId      String
  sourceType     SourceType
  sourceLocation String        @db.Text
  specVersion    SpecVersion
  title          String
  version        String?
  rawSpecJson    Json
  importedAt     DateTime      @default(now())
  contentHash    String
  service        ApiService    @relation(fields: [serviceId], references: [id], onDelete: Cascade)
  endpoints      ApiEndpoint[]
  schemas        ApiSchema[]

  @@index([serviceId, importedAt])
  @@index([contentHash])
}

model ApiEndpoint {
  id              String           @id @default(cuid())
  serviceId       String
  documentId      String
  method          String
  path            String
  operationId     String?
  summary         String?          @db.Text
  description     String?          @db.Text
  tags            Json
  deprecated      Boolean          @default(false)
  securitySummary String?          @db.Text
  service         ApiService       @relation(fields: [serviceId], references: [id], onDelete: Cascade)
  document        ApiDocument      @relation(fields: [documentId], references: [id], onDelete: Cascade)
  parameters      ApiParameter[]
  requestBodies   ApiRequestBody[]
  responses       ApiResponse[]

  @@unique([documentId, method, path])
  @@index([serviceId, method])
  @@index([serviceId, path])
}

model ApiParameter {
  id          String      @id @default(cuid())
  endpointId  String
  name        String
  in          String
  required    Boolean     @default(false)
  schemaJson  Json?
  description String?     @db.Text
  endpoint    ApiEndpoint @relation(fields: [endpointId], references: [id], onDelete: Cascade)

  @@index([endpointId])
  @@index([name])
}

model ApiRequestBody {
  id          String      @id @default(cuid())
  endpointId  String
  required    Boolean     @default(false)
  contentType String
  schemaName  String?
  schemaJson  Json?
  description String?     @db.Text
  endpoint    ApiEndpoint @relation(fields: [endpointId], references: [id], onDelete: Cascade)

  @@index([endpointId])
  @@index([schemaName])
}

model ApiResponse {
  id          String      @id @default(cuid())
  endpointId  String
  statusCode  String
  description String?     @db.Text
  contentType String?
  schemaName  String?
  schemaJson  Json?
  endpoint    ApiEndpoint @relation(fields: [endpointId], references: [id], onDelete: Cascade)

  @@index([endpointId])
  @@index([schemaName])
}

model ApiSchema {
  id          String              @id @default(cuid())
  serviceId   String
  documentId  String
  name        String
  schemaJson  Json
  description String?             @db.Text
  service     ApiService          @relation(fields: [serviceId], references: [id], onDelete: Cascade)
  document    ApiDocument         @relation(fields: [documentId], references: [id], onDelete: Cascade)
  properties  ApiSchemaProperty[]

  @@unique([documentId, name])
  @@index([serviceId, name])
}

model ApiSchemaProperty {
  id          String    @id @default(cuid())
  schemaId    String
  name        String
  type        String?
  required    Boolean   @default(false)
  description String?   @db.Text
  schemaJson  Json?
  schema      ApiSchema @relation(fields: [schemaId], references: [id], onDelete: Cascade)

  @@index([schemaId])
  @@index([name])
}

enum SourceType {
  url
  file
}

enum SpecVersion {
  openapi3
  swagger2
}
```

- [ ] **Step 2: Create environment parser**

Create `src/config/env.ts`:

```ts
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
});

export function readEnv(input = process.env) {
  return envSchema.parse(input);
}
```

- [ ] **Step 3: Create Prisma client**

Create `src/db/prisma.ts`:

```ts
import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();
```

- [ ] **Step 4: Generate Prisma client**

Run:

```bash
npm run prisma:generate
```

Expected: Prisma client generation succeeds.

- [ ] **Step 5: Create initial migration**

Run only when a local MySQL database is available and `DATABASE_URL` is configured:

```bash
npm run prisma:migrate -- --name init
```

Expected: migration is created under `prisma/migrations/` and applied to MySQL.

- [ ] **Step 6: Verify typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add prisma/schema.prisma prisma/migrations src/config/env.ts src/db/prisma.ts
git commit -m "feat: add prisma api context schema"
```

---
