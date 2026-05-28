import type { Command } from "commander";
import { afterEach, describe, expect, it, vi } from "vitest";

const originalArgv = process.argv;
const originalExitCode = process.exitCode;

afterEach(() => {
  process.argv = originalArgv;
  process.exitCode = originalExitCode;
  vi.doUnmock("../../src/cli/commands/importSwagger.js");
  vi.doUnmock("../../src/db/prisma.js");
  vi.doUnmock("../../src/shared/logger.js");
  vi.resetModules();
});

describe("CLI entrypoint", () => {
  it("disconnects Prisma after successful command parsing", async () => {
    const { disconnect } = await importCliWithAction(async () => undefined);

    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it("logs command errors, sets a failure exit code, and disconnects Prisma", async () => {
    const { disconnect, error } = await importCliWithAction(async () => {
      throw new Error("command failed");
    });

    expect(error).toHaveBeenCalledWith("command failed");
    expect(process.exitCode).toBe(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});

async function importCliWithAction(action: () => Promise<void>): Promise<{
  disconnect: ReturnType<typeof vi.fn>;
  error: ReturnType<typeof vi.fn>;
}> {
  const disconnect = vi.fn().mockResolvedValue(undefined);
  const error = vi.fn();

  process.argv = ["node", "swagger-mcp", "import"];
  process.exitCode = undefined;
  vi.resetModules();
  vi.doMock("../../src/db/prisma.js", () => ({
    prisma: {
      $disconnect: disconnect,
    },
  }));
  vi.doMock("../../src/shared/logger.js", () => ({
    logger: {
      info: vi.fn(),
      error,
    },
  }));
  vi.doMock("../../src/cli/commands/importSwagger.js", async () => {
    const commander = await vi.importActual<typeof import("commander")>("commander");

    return {
      createImportSwaggerCommand(): Command {
        return new commander.Command("import").action(action);
      },
    };
  });

  await import("../../src/cli/index.js");
  await vi.waitFor(() => expect(disconnect).toHaveBeenCalledTimes(1));

  return { disconnect, error };
}
