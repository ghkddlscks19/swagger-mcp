#!/usr/bin/env node
import { Command } from "commander";
import { createImportSwaggerCommand } from "./commands/importSwagger.js";
import { logger } from "../shared/logger.js";

const program = new Command();

program.name("swagger-mcp").description("Swagger/OpenAPI API Context MCP CLI").version("0.1.0");
program.addCommand(createImportSwaggerCommand());

program.parseAsync(process.argv).catch((error: unknown) => {
  logger.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
