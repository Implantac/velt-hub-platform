#!/usr/bin/env node
/** Runs the repository's rollback-only SQL regression files on an isolated database. */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const databaseUrl = process.env.SUPABASE_DB_URL ?? process.env.DB_URL;
if (!databaseUrl) {
  console.error("Set SUPABASE_DB_URL (or DB_URL) to an isolated Supabase test database.");
  process.exit(2);
}

const files = readdirSync(path.join(root, "supabase/tests"))
  .filter((name) => name.endsWith(".sql"))
  .sort();
if (files.length === 0) throw new Error("No SQL regression files found.");

for (const name of files) {
  const file = path.join(root, "supabase/tests", name);
  const result = spawnSync(
    "psql",
    [
      "--no-psqlrc",
      "--quiet",
      "--tuples-only",
      "--no-align",
      "--set=ON_ERROR_STOP=1",
      "--file",
      file,
      databaseUrl,
    ],
    { encoding: "utf8", maxBuffer: 24 * 1024 * 1024 },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.stderr.write(
      result.stderr || result.stdout || `${name}: psql exited ${result.status}\n`,
    );
    process.exit(result.status || 1);
  }

  const receipts = result.stdout
    .split(/\r?\n/)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter((value) => value && typeof value === "object" && "all_passed" in value);
  assert.equal(receipts.length, 1, `${name} must emit exactly one structured all_passed receipt`);
  const receipt = receipts[0];
  if (receipt.all_passed !== true || receipt.failed !== 0 || receipt.total !== receipt.passed) {
    console.error(`${name}: ${JSON.stringify(receipt)}`);
    process.exit(1);
  }
  console.log(`PASS ${name}: ${receipt.passed}/${receipt.total}`);
}
console.log(`PASS all ${files.length} rollback-only SQL suites`);
