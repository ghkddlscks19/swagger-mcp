import { Command } from "commander";
import { SourceType } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createImportSwaggerCommand } from "../../src/cli/commands/importSwagger.js";
import { importSwaggerDocument } from "../../src/importer/importSwaggerDocument.js";
import { loadSwaggerFromFile, loadSwaggerFromUrl } from "../../src/importer/loadSwagger.js";

vi.mock("../../src/importer/importSwaggerDocument.js", () => ({
  importSwaggerDocument: vi.fn(),
}));

vi.mock("../../src/importer/loadSwagger.js", () => ({
  loadSwaggerFromFile: vi.fn(),
  loadSwaggerFromUrl: vi.fn(),
}));

const importSwaggerDocumentMock = vi.mocked(importSwaggerDocument);
const loadSwaggerFromFileMock = vi.mocked(loadSwaggerFromFile);
const loadSwaggerFromUrlMock = vi.mocked(loadSwaggerFromUrl);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("createImportSwaggerCommand", () => {
  it("requires exactly one source option", async () => {
    const program = createProgram();

    await expect(program.parseAsync(["node", "test", "import"], { from: "node" })).rejects.toThrow(
      "Provide exactly one of --url or --file",
    );
  });

  it("imports a local Swagger file", async () => {
    loadSwaggerFromFileMock.mockResolvedValue({
      spec: { openapi: "3.0.0" },
      sourceType: SourceType.FILE,
      sourceLocation: "openapi.json",
    });
    importSwaggerDocumentMock.mockResolvedValue({
      status: "imported",
      serviceName: "orders",
      endpointCount: 2,
      schemaCount: 1,
      contentHash: "hash",
    });
    const infoSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const program = createProgram();

    await program.parseAsync(["node", "test", "import", "--service", "orders", "--file", "openapi.json"], {
      from: "node",
    });

    expect(loadSwaggerFromFileMock).toHaveBeenCalledWith("openapi.json");
    expect(loadSwaggerFromUrlMock).not.toHaveBeenCalled();
    expect(importSwaggerDocumentMock).toHaveBeenCalledWith({
      spec: { openapi: "3.0.0" },
      sourceType: SourceType.FILE,
      sourceLocation: "openapi.json",
      serviceName: "orders",
    });
    expect(infoSpy).toHaveBeenCalledWith("Import imported: service=orders endpoints=2 schemas=1");
    infoSpy.mockRestore();
  });
});

function createProgram(): Command {
  const program = new Command();
  program.exitOverride();
  program.addCommand(createImportSwaggerCommand());
  return program;
}
