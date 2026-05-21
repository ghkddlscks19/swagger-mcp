# Task 5: Swagger Loader and Hashing

Parent plan: [Swagger MCP MVP](../2026-05-21-swagger-mcp-mvp.md)

**Files:**
- Create: `src/importer/loadSwagger.ts`
- Create: `src/shared/hash.ts`
- Create: `src/shared/errors.ts`
- Create: `tests/importer/loadSwagger.test.ts`
- Create: `tests/shared/hash.test.ts`

- [ ] **Step 1: Write hash tests**

Create `tests/shared/hash.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { hashJson } from "../../src/shared/hash";

describe("hashJson", () => {
  it("returns the same hash for objects with different key order", () => {
    expect(hashJson({ b: 2, a: 1 })).toBe(hashJson({ a: 1, b: 2 }));
  });
});
```

- [ ] **Step 2: Implement stable JSON hashing**

Create `src/shared/hash.ts`:

```ts
import { createHash } from "node:crypto";

export function hashJson(value: unknown): string {
  return createHash("sha256").update(stableStringify(value)).digest("hex");
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }

  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([key, nested]) => `${JSON.stringify(key)}:${stableStringify(nested)}`).join(",")}}`;
  }

  return JSON.stringify(value);
}
```

- [ ] **Step 3: Write loader tests**

Create `tests/importer/loadSwagger.test.ts`:

```ts
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadSwaggerFromFile } from "../../src/importer/loadSwagger";

let tempDir: string | undefined;

afterEach(async () => {
  if (tempDir) await rm(tempDir, { recursive: true, force: true });
  tempDir = undefined;
});

describe("loadSwaggerFromFile", () => {
  it("loads JSON files", async () => {
    tempDir = await mkdtemp(join(tmpdir(), "swagger-mcp-"));
    const file = join(tempDir, "openapi.json");
    await writeFile(file, JSON.stringify({ openapi: "3.0.0", info: { title: "JSON API" } }));

    await expect(loadSwaggerFromFile(file)).resolves.toMatchObject({
      spec: { openapi: "3.0.0", info: { title: "JSON API" } },
      sourceLocation: file,
      sourceType: "file",
    });
  });

  it("loads YAML files", async () => {
    tempDir = await mkdtemp(join(tmpdir(), "swagger-mcp-"));
    const file = join(tempDir, "openapi.yaml");
    await writeFile(file, "openapi: 3.0.0\ninfo:\n  title: YAML API\n");

    const loaded = await loadSwaggerFromFile(file);
    expect(loaded.spec).toMatchObject({ openapi: "3.0.0", info: { title: "YAML API" } });
  });
});
```

- [ ] **Step 4: Implement loader and errors**

Create `src/shared/errors.ts`:

```ts
export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppError";
  }
}
```

Create `src/importer/loadSwagger.ts`:

```ts
import { readFile } from "node:fs/promises";
import YAML from "yaml";
import { AppError } from "../shared/errors.js";

export interface LoadedSwagger {
  spec: unknown;
  sourceType: "url" | "file";
  sourceLocation: string;
}

export async function loadSwaggerFromFile(filePath: string): Promise<LoadedSwagger> {
  const content = await readFile(filePath, "utf8");
  return {
    spec: parseDocument(content, filePath),
    sourceType: "file",
    sourceLocation: filePath,
  };
}

export async function loadSwaggerFromUrl(url: string): Promise<LoadedSwagger> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new AppError(`Failed to fetch Swagger URL: ${response.status} ${response.statusText}`);
  }

  const content = await response.text();
  return {
    spec: parseDocument(content, url),
    sourceType: "url",
    sourceLocation: url,
  };
}

function parseDocument(content: string, source: string): unknown {
  try {
    return JSON.parse(content);
  } catch {
    try {
      return YAML.parse(content);
    } catch (error) {
      throw new AppError(`Failed to parse Swagger document from ${source}`);
    }
  }
}
```

- [ ] **Step 5: Run tests**

Run:

```bash
npm test -- tests/shared/hash.test.ts tests/importer/loadSwagger.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/shared/hash.ts src/shared/errors.ts src/importer/loadSwagger.ts tests/shared/hash.test.ts tests/importer/loadSwagger.test.ts
git commit -m "feat: load and hash swagger documents"
```

---
