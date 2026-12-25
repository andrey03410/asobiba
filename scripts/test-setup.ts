// Vitest global setup: recreates storage/test with a fresh database from migrations.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

/** A separate root per process lets parts of the suite run side by side. It is wiped, so only test folders qualify. */
export function testRoot(value = process.env.ASOBIBA_TEST_ROOT ?? "storage/test"): string {
  if (!/^storage\/test(-[\w-]+)?$/.test(value)) throw new Error("ASOBIBA_TEST_ROOT must be storage/test or storage/test-<name>");
  return resolve(import.meta.dirname, "..", value);
}

export const TEST_ROOT = testRoot();

export default function setup() {
  rmSync(TEST_ROOT, { recursive: true, force: true });
  mkdirSync(TEST_ROOT, { recursive: true });
  execFileSync("node", [resolve(import.meta.dirname, "prisma.mjs"), "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: `file:${resolve(TEST_ROOT, "test.db")}` },
    stdio: "pipe",
  });
}
