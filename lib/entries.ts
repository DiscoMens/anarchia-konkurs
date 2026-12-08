import { promises as fs } from "fs";
import path from "path";
import type { Entry } from "./entryTypes";

export { resolveEntryStep } from "./entryTypes";
export type { Entry, EntryStatus, EntryStep } from "./entryTypes";

// Zgłoszenia zapisują się do pliku data/zgloszenia.json
// (na hostingu typu Vercel podmień to na bazę danych – tam pliki nie są trwałe)
export const ENTRIES_FILE = path.join(process.cwd(), "data", "zgloszenia.json");

export async function readEntries(): Promise<Entry[]> {
  try {
    return JSON.parse(await fs.readFile(ENTRIES_FILE, "utf8"));
  } catch {
    return [];
  }
}

export async function writeEntries(entries: Entry[]) {
  await fs.mkdir(path.dirname(ENTRIES_FILE), { recursive: true });
  await fs.writeFile(ENTRIES_FILE, JSON.stringify(entries, null, 2), "utf8");
}
