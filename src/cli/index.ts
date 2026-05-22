#!/usr/bin/env node
import { Command } from "commander";
import { createImportSwaggerCommand } from "./commands/importSwagger.js";
import { prisma } from "../db/prisma.js";
import { logger } from "../shared/logger.js";

const program = new Command();

program.name("swagger-mcp").description("Swagger/OpenAPI API Context MCP CLI").version("0.1.0");
program.addCommand(createImportSwaggerCommand());

async function main(): Promise<void> {
  try {
    await program.parseAsync(process.argv);
  } catch (error) {
    logger.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

void main();
