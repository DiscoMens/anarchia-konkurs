import { get, put } from "@vercel/blob";
import { promises as fs } from "fs";
import path from "path";
import type { Entry } from "./entryTypes";

export { resolveEntryStep } from "./entryTypes";
export type { Entry, EntryStatus, EntryStep } from "./entryTypes";

// Zgłoszenia zapisują się do Vercel Blob (gdy skonfigurowano BLOB_STORE_ID / BLOB_READ_WRITE_TOKEN)
// albo lokalnie do pliku data/zgloszenia.json podczas pracy deweloperskiej.
export const ENTRIES_FILE = path.join(process.cwd(), "data", "zgloszenia.json");
const BLOB_PATH = "anarchia/zgloszenia.json";

function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

export async function readEntries(): Promise<Entry[]> {
  if (isBlobConfigured()) {
    try {
      const result = await get(BLOB_PATH, { access: "private", useCache: false });
      if (!result || result.statusCode !== 200 || !result.stream) {
        return [];
      }
      const text = await new Response(result.stream).text();
      return JSON.parse(text) as Entry[];
    } catch {
      return [];
    }
  }

  try {
    return JSON.parse(await fs.readFile(ENTRIES_FILE, "utf8"));
  } catch {
    return [];
  }
}

export async function writeEntries(entries: Entry[]) {
  const payload = JSON.stringify(entries, null, 2);

  if (isBlobConfigured()) {
    await put(BLOB_PATH, payload, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
    return;
  }

  await fs.mkdir(path.dirname(ENTRIES_FILE), { recursive: true });
  await fs.writeFile(ENTRIES_FILE, payload, "utf8");
}
