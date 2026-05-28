import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SourceType } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadSwaggerFromFile, loadSwaggerFromUrl } from "../../src/importer/loadSwagger.js";
import { AppError } from "../../src/shared/errors.js";

let tempDir: string | undefined;

afterEach(async () => {
  vi.unstubAllGlobals();

  if (tempDir) {
    await rm(tempDir, { recursive: true, force: true });
  }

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
      sourceType: SourceType.FILE,
    });
  });

  it("loads YAML files", async () => {
    tempDir = await mkdtemp(join(tmpdir(), "swagger-mcp-"));
    const file = join(tempDir, "openapi.yaml");
    await writeFile(file, "openapi: 3.0.0\ninfo:\n  title: YAML API\n");

    const loaded = await loadSwaggerFromFile(file);

    expect(loaded).toMatchObject({
      spec: { openapi: "3.0.0", info: { title: "YAML API" } },
      sourceLocation: file,
      sourceType: SourceType.FILE,
    });
  });

  it("includes the file path when parsing fails", async () => {
    tempDir = await mkdtemp(join(tmpdir(), "swagger-mcp-"));
    const file = join(tempDir, "broken.yaml");
    await writeFile(file, "openapi: [unterminated\n");

    await expect(loadSwaggerFromFile(file)).rejects.toThrow(file);
  });
});

describe("loadSwaggerFromUrl", () => {
  it("loads Swagger documents from URLs with built-in fetch", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ swagger: "2.0", info: { title: "URL API" } }), {
        status: 200,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(loadSwaggerFromUrl("https://example.com/swagger.json")).resolves.toMatchObject({
      spec: { swagger: "2.0", info: { title: "URL API" } },
      sourceLocation: "https://example.com/swagger.json",
      sourceType: SourceType.URL,
    });
    expect(fetchMock).toHaveBeenCalledWith("https://example.com/swagger.json");
  });

  it("raises AppError for failed URL responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("not found", { status: 404, statusText: "Not Found" })),
    );

    await expect(loadSwaggerFromUrl("https://example.com/missing.json")).rejects.toThrow(AppError);
    await expect(loadSwaggerFromUrl("https://example.com/missing.json")).rejects.toThrow(
      "Failed to fetch Swagger URL https://example.com/missing.json: 404 Not Found",
    );
  });

  it("includes the URL when fetch rejects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network unavailable")));

    await expect(loadSwaggerFromUrl("https://example.com/unreachable.json")).rejects.toThrow(AppError);
    await expect(loadSwaggerFromUrl("https://example.com/unreachable.json")).rejects.toThrow(
      "Failed to fetch Swagger URL https://example.com/unreachable.json",
    );
  });

  it("includes the URL when reading the response body fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        text: vi.fn().mockRejectedValue(new Error("body unavailable")),
      }),
    );

    await expect(loadSwaggerFromUrl("https://example.com/body-error.json")).rejects.toThrow(AppError);
    await expect(loadSwaggerFromUrl("https://example.com/body-error.json")).rejects.toThrow(
      "Failed to read Swagger URL response https://example.com/body-error.json",
    );
  });

  it("includes the URL when parsing fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("openapi: [unterminated\n", { status: 200 })),
    );

    await expect(loadSwaggerFromUrl("https://example.com/broken.yaml")).rejects.toThrow(
      "https://example.com/broken.yaml",
    );
  });
});
