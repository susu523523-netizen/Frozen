import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { EXCEL_FILENAME, loadInitialDatabaseFromExcel } from "./excel-loader";
import seedData from "./seed-data.json";
import type { DatabaseState } from "./types";

const globalForDb = globalThis as unknown as {
  __frozenVegDbCache?: DatabaseState;
};

function getDataFilePath(): string {
  const isServerless = Boolean(
    process.env.VERCEL ||
      process.env.VERCEL_ENV ||
      process.env.AWS_LAMBDA_FUNCTION_NAME
  );
  const baseDir = isServerless
    ? path.join(os.tmpdir(), "frozen-veg-auto-order")
    : path.join(process.cwd(), ".data");
  return path.join(baseDir, "db.json");
}

function getFallbackTempFilePath(): string {
  return path.join(os.tmpdir(), "frozen-veg-auto-order", "db.json");
}

function createInitialDatabase(): DatabaseState {
  const excelPath = path.join(process.cwd(), EXCEL_FILENAME);
  if (fs.existsSync(excelPath)) {
    return loadInitialDatabaseFromExcel(excelPath);
  }
  return structuredClone(seedData) as DatabaseState;
}

export function readDatabase(): DatabaseState {
  const dbFile = getDataFilePath();
  if (fs.existsSync(dbFile)) {
    try {
      const raw = fs.readFileSync(dbFile, "utf-8");
      const parsed = JSON.parse(raw) as DatabaseState;
      globalForDb.__frozenVegDbCache = parsed;
      return parsed;
    } catch {
      // fall through to memory/initial
    }
  }

  if (globalForDb.__frozenVegDbCache) {
    return globalForDb.__frozenVegDbCache;
  }

  const initial = createInitialDatabase();
  writeDatabase(initial);
  return initial;
}

export function writeDatabase(state: DatabaseState): void {
  globalForDb.__frozenVegDbCache = state;
  const serialized = JSON.stringify(state, null, 2);

  for (const target of [getDataFilePath(), getFallbackTempFilePath()]) {
    try {
      const dir = path.dirname(target);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(target, serialized, "utf-8");
      return;
    } catch {
      // Try next writable location (e.g. /tmp on read-only serverless FS)
    }
  }
}

export function resetDatabaseFromExcel(): DatabaseState {
  const initial = createInitialDatabase();
  writeDatabase(initial);
  return initial;
}

export function updateDatabase(
  mutator: (state: DatabaseState) => DatabaseState | void
): DatabaseState {
  const state = readDatabase();
  const next = mutator(state) ?? state;
  writeDatabase(next);
  return next;
}
