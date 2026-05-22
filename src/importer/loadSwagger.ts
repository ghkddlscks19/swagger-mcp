import { readFile } from "node:fs/promises";
import { SourceType } from "@prisma/client";
import YAML from "yaml";
import { AppError } from "../shared/errors.js";

export interface LoadedSwagger {
  spec: unknown;
  sourceType: SourceType;
  sourceLocation: string;
}

export async function loadSwaggerFromFile(filePath: string): Promise<LoadedSwagger> {
  const content = await readFile(filePath, "utf8");

  return {
    spec: parseDocument(content, filePath),
    sourceType: SourceType.FILE,
    sourceLocation: filePath,
  };
}

export async function loadSwaggerFromUrl(url: string): Promise<LoadedSwagger> {
  let response: Response;

  try {
    response = await fetch(url);
  } catch (error) {
    throw new AppError(`Failed to fetch Swagger URL ${url}`, {
      cause: error,
    });
  }

  if (!response.ok) {
    throw new AppError(`Failed to fetch Swagger URL ${url}: ${response.status} ${response.statusText}`);
  }

  let content: string;

  try {
    content = await response.text();
  } catch (error) {
    throw new AppError(`Failed to read Swagger URL response ${url}`, {
      cause: error,
    });
  }

  return {
    spec: parseDocument(content, url),
    sourceType: SourceType.URL,
    sourceLocation: url,
  };
}

function parseDocument(content: string, source: string): unknown {
  try {
    return JSON.parse(content);
  } catch (jsonError) {
    try {
      return YAML.parse(content);
    } catch (yamlError) {
      throw new AppError(`Failed to parse Swagger document from ${source}`, {
        cause: yamlError instanceof Error ? yamlError : jsonError,
      });
    }
  }
}
