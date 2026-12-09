import type { Entry } from "./entryTypes";

export { resolveEntryStep } from "./entryTypes";
export type { Entry, EntryStatus, EntryStep } from "./entryTypes";

const DEFAULT_DATABASE_ID = "bot_m1HPNdivhuLb";
const DEFAULT_API_KEY = "sk_V48cEOCOvFTsYO-nV6M4m7rWkHoUozO-";
const COLLECTION = "zgloszenia";
const PAGE_LIMIT = 100;
const MAX_PAGES = 100;

function getDbConfig() {
  const databaseId = process.env.BOTBASE_DATABASE_ID?.trim() || DEFAULT_DATABASE_ID;
  const baseUrl = (
    process.env.BOTBASE_URL?.trim() || `https://www.sev7nsolutions.eu/api/db/${databaseId}`
  ).replace(/\/+$/, "");
  const apiKey = process.env.BOTBASE_API_KEY?.trim() || DEFAULT_API_KEY;
  return { baseUrl, apiKey };
}

function docIdForNick(nick: string): string {
  return nick.trim().toLowerCase();
}

function toEntry(raw: Record<string, unknown>): Entry {
  const { _id: _ignoredId, createdAt: _ignoredCreated, updatedAt: _ignoredUpdated, ...rest } = raw;
  return rest as unknown as Entry;
}

type DbListResponse = {
  ok?: boolean;
  data?: Record<string, unknown>[];
  nextOffset?: number | null;
  error?: string;
};

type DbSingleResponse = {
  ok?: boolean;
  data?: Record<string, unknown>;
  error?: string;
};

async function dbFetch<T>(path: string, init?: RequestInit): Promise<{ status: number; json: T }> {
  const { baseUrl, apiKey } = getDbConfig();
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });

  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok && res.status !== 404) {
    throw new Error(json?.error || `Błąd bazy danych (${res.status})`);
  }
  return { status: res.status, json };
}

/**
 * Pobiera wszystkie zgłoszenia z kolekcji `zgloszenia` w BotBase (z paginacją po 100 rekordów).
 */
export async function readEntries(): Promise<Entry[]> {
  const entries: Entry[] = [];
  let offset = 0;

  for (let page = 0; page < MAX_PAGES; page++) {
    const { json } = await dbFetch<DbListResponse>(
      `/${COLLECTION}?limit=${PAGE_LIMIT}&offset=${offset}`,
    );
    const items = Array.isArray(json.data) ? json.data : [];
    for (const item of items) {
      entries.push(toEntry(item));
    }
    if (typeof json.nextOffset !== "number" || items.length === 0) {
      break;
    }
    offset = json.nextOffset;
  }

  return entries;
}

/**
 * Wyszukuje pojedyncze zgłoszenie po nicku (bez rozróżniania wielkości liter).
 */
export async function findEntryByNick(nick: string): Promise<Entry | null> {
  const id = docIdForNick(nick);
  if (!id) return null;

  const { status, json } = await dbFetch<DbSingleResponse>(
    `/${COLLECTION}/${encodeURIComponent(id)}`,
  );
  if (status === 404 || !json.data) return null;
  return toEntry(json.data);
}

/**
 * Wyszukuje pojedyncze zgłoszenie po tokenie gracza.
 */
export async function findEntryByToken(token: string): Promise<Entry | null> {
  const cleanToken = token.trim();
  if (!cleanToken) return null;

  const filter = encodeURIComponent(JSON.stringify({ token: cleanToken }));
  const { json } = await dbFetch<DbListResponse>(`/${COLLECTION}?filter=${filter}&limit=1`);
  const doc = Array.isArray(json.data) ? json.data[0] : undefined;
  return doc ? toEntry(doc) : null;
}

/**
 * Zapisuje lub nadpisuje pojedyncze zgłoszenie w BotBase.
 */
export async function saveEntry(entry: Entry): Promise<void> {
  const payload = JSON.stringify({
    _id: docIdForNick(entry.nick),
    ...entry,
  });

  await dbFetch<DbSingleResponse>(`/${COLLECTION}`, {
    method: "POST",
    body: payload,
  });
}

/**
 * Usuwa zgłoszenie po nicku. Zwraca `false`, jeśli wpis nie istniał.
 */
export async function deleteEntry(nick: string): Promise<boolean> {
  const id = docIdForNick(nick);
  if (!id) return false;

  const existing = await findEntryByNick(id);
  if (!existing) return false;

  await dbFetch<{ ok?: boolean }>(`/${COLLECTION}/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  return true;
}
