import fs from "node:fs";
import path from "node:path";
import { loadInitialDatabaseFromExcel } from "./excel-loader";
import type { DatabaseState } from "./types";

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "db.json");

export function readDatabase(): DatabaseState {
  if (!fs.existsSync(DB_FILE)) {
    const initial = loadInitialDatabaseFromExcel();
    writeDatabase(initial);
    return initial;
  }
  const raw = fs.readFileSync(DB_FILE, "utf-8");
  return JSON.parse(raw) as DatabaseState;
}

export function writeDatabase(state: DatabaseState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), "utf-8");
}

export function resetDatabaseFromExcel(): DatabaseState {
  const initial = loadInitialDatabaseFromExcel();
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
