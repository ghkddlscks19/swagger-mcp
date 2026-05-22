import { createHash } from "node:crypto";

export function hashJson(value: unknown): string {
  return createHash("sha256").update(stableStringify(value)).digest("hex");
}

function stableStringify(value: unknown): string {
  if (value === null) {
    return "null";
  }

  if (value === undefined) {
    return "undefined";
  }

  if (Array.isArray(value)) {
    const values = Array.from({ length: value.length }, (_, index) =>
      stableStringify(index in value ? value[index] : undefined),
    );

    return `array:[${values.join(",")}]`;
  }

  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0,
    );

    return `object:{${entries
      .map(([key, nested]) => `${JSON.stringify(key)}:${stableStringify(nested)}`)
      .join(",")}}`;
  }

  if (typeof value === "bigint") {
    return `bigint:${value.toString()}`;
  }

  return `${typeof value}:${JSON.stringify(value)}`;
}
