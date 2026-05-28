import { Command } from "commander";
import { importSwaggerDocument } from "../../importer/importSwaggerDocument.js";
import { loadSwaggerFromFile, loadSwaggerFromUrl } from "../../importer/loadSwagger.js";
import { logger } from "../../shared/logger.js";

export function createImportSwaggerCommand(): Command {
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
