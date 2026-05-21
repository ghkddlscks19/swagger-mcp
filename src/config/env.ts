import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
});

export function readEnv(input = process.env) {
  return envSchema.parse(input);
}
