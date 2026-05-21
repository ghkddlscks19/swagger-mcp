# Task 7: CLI Import Command

Parent plan: [Swagger MCP MVP](../2026-05-21-swagger-mcp-mvp.md)

**Files:**
- Create: `src/cli/index.ts`
- Create: `src/cli/commands/importSwagger.ts`
- Create: `src/shared/logger.ts`

- [ ] **Step 1: Create logger**

Create `src/shared/logger.ts`:

```ts
export const logger = {
  info(message: string) {
    console.log(message);
  },
  error(message: string) {
    console.error(message);
  },
};
```

- [ ] **Step 2: Create import command**

Create `src/cli/commands/importSwagger.ts`:

```ts
import { Command } from "commander";
import { importSwaggerDocument } from "../../importer/importSwaggerDocument.js";
import { loadSwaggerFromFile, loadSwaggerFromUrl } from "../../importer/loadSwagger.js";
import { logger } from "../../shared/logger.js";

export function createImportSwaggerCommand() {
  return new Command("import")
    .description("Import a Swagger/OpenAPI document")
    .option("--service <name>", "Stable service name")
    .option("--url <url>", "Swagger/OpenAPI URL")
    .option("--file <path>", "Local Swagger/OpenAPI file")
    .action(async (options: { service?: string; url?: string; file?: string }) => {
      if ((options.url && options.file) || (!options.url && !options.file)) {
        throw new Error("Provide exactly one of --url or --file");
      }

      const loaded = options.url
        ? await loadSwaggerFromUrl(options.url)
        : await loadSwaggerFromFile(options.file as string);

      const result = await importSwaggerDocument({
        spec: loaded.spec,
        sourceType: loaded.sourceType,
        sourceLocation: loaded.sourceLocation,
        serviceName: options.service,
      });

      logger.info(
        `Import ${result.status}: service=${result.serviceName} endpoints=${result.endpointCount} schemas=${result.schemaCount}`,
      );
    });
}
```

- [ ] **Step 3: Create CLI entrypoint**

Create `src/cli/index.ts`:

```ts
#!/usr/bin/env node
import { Command } from "commander";
import { createImportSwaggerCommand } from "./commands/importSwagger.js";
import { logger } from "../shared/logger.js";

const program = new Command();

program.name("swagger-mcp").description("Swagger/OpenAPI API Context MCP CLI").version("0.1.0");
program.addCommand(createImportSwaggerCommand());

program.parseAsync(process.argv).catch((error) => {
  logger.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
```

- [ ] **Step 4: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 5: Smoke test CLI validation**

Run:

```bash
npm run dev:cli -- import
```

Expected: exits with message `Provide exactly one of --url or --file`.

- [ ] **Step 6: Commit**

```bash
git add src/cli src/shared/logger.ts
git commit -m "feat: add swagger import cli"
```

---
