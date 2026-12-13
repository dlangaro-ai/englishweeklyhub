import { del, list, put } from "@vercel/blob";
import { unstable_cache, revalidateTag } from "next/cache";
import { weeks as defaultWeeks, Week } from "./courseData";
import { listActivityToHtml } from "./sanitizeHtml";

const DATA_PREFIX = "course-data";
const CACHE_TAG = "course-data";

function blobConfigured() {
  // Either a static read-write token, or a Blob store connected via OIDC
  // (which adds BLOB_STORE_ID; the OIDC token itself is injected by Vercel
  // at runtime and isn't something you set by hand).
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

function latestBlob<T extends { pathname: string }>(blobs: T[]): T | undefined {
  return blobs.slice().sort((a, b) => b.pathname.localeCompare(a.pathname))[0];
}

// If courseData.ts's default week count ever grows (e.g. 40 -> 41 weeks),
// this fills in any week numbers missing from what's already saved — without
// touching or overwriting any week that's already been edited and stored.
function mergeWithDefaults(stored: Week[]): Week[] {
  const storedNumbers = new Set(stored.map((week) => week.number));
  const missing = defaultWeeks.filter((week) => !storedNumbers.has(week.number));
  if (missing.length === 0) return stored;
  return [...stored, ...missing].sort((a, b) => a.number - b.number);
}

// "books" and "homework" used to be saved as one-line-per-item string[]
// lists; they're now a single rich-text HTML string like "summary". Convert
// old array data on read so nothing already saved silently disappears.
// "libraryText" is new — backfill it too so older saved weeks don't crash.
type LegacyWeek = Omit<Week, "books" | "homework" | "libraryText"> & {
  books: string | string[];
  homework: string | string[];
  libraryText?: string;
};

function normalizeWeek(week: LegacyWeek): Week {
  const books = Array.isArray(week.books) ? listActivityToHtml(week.books.join("\n")) : week.books;
  const homework = Array.isArray(week.homework) ? listActivityToHtml(week.homework.join("\n")) : week.homework;
  return { ...week, books, homework, libraryText: week.libraryText ?? "" };
}

// A failed read throws instead of returning the defaults, so the cache below
// never keeps the starting content in place of the saved weeks.
async function fetchWeeks(): Promise<Week[]> {
  if (!blobConfigured()) return defaultWeeks;

  const { blobs } = await list({ prefix: DATA_PREFIX, limit: 1000 });
  const match = latestBlob(blobs);
  if (!match) return defaultWeeks;

  const response = await fetch(match.url, { cache: "no-store" });
  if (!response.ok) throw new Error(`Weeks read failed: ${response.status}`);

  const stored = (await response.json()) as LegacyWeek[];
  return mergeWithDefaults(stored.map(normalizeWeek));
}

// Cached between edits so students loading the site don't hit Blob storage.
// Re-reads only after saveWeeks() invalidates it below. (No timed re-read:
// each re-read calls list(), and on the Hobby plan list() counts toward the
// 2,000 Advanced Operations a month.)
const loadWeeksCached = unstable_cache(fetchWeeks, ["course-data"], { tags: [CACHE_TAG] });

export async function loadWeeks(): Promise<Week[]> {
  try {
    return await loadWeeksCached();
  } catch (error) {
    console.error("Loading weeks failed:", error);
    return defaultWeeks;
  }
}

export async function saveWeeks(weeks: Week[]): Promise<void> {
  if (!blobConfigured()) {
    throw new Error("Blob storage is not connected to this project yet.");
  }

  // Vercel's public Blob storage caches content at the CDN level, per URL,
  // for up to a month — overwriting the same pathname can keep serving the
  // old version regardless of application-level cache invalidation. Writing
  // to a fresh, never-before-seen pathname every time sidesteps that entirely.
  const { blobs: previous } = await list({ prefix: DATA_PREFIX, limit: 1000 }).catch(() => ({
    blobs: [] as { url: string }[]
  }));

  await put(`${DATA_PREFIX}-${Date.now()}.json`, JSON.stringify(weeks), {
    access: "public",
    addRandomSuffix: false,
    contentType: "application/json"
  });

  revalidateTag(CACHE_TAG, { expire: 0 });

  if (previous.length > 0) {
    await del(previous.map((blob) => blob.url)).catch(() => {
      // Best-effort cleanup — a leftover old copy doesn't hurt correctness
      // since reads always pick the most recent pathname.
    });
  }
}

export async function uploadImage(file: File): Promise<string> {
  if (!blobConfigured()) {
    throw new Error("Blob storage is not connected to this project yet.");
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "-");
  const pathname = `images/${Date.now()}-${safeName}`;
  const result = await put(pathname, file, { access: "public" });
  return result.url;
}

export async function uploadAudio(file: File): Promise<string> {
  if (!blobConfigured()) {
    throw new Error("Blob storage is not connected to this project yet.");
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "-");
  const pathname = `audio/${Date.now()}-${safeName}`;
  const result = await put(pathname, file, { access: "public", contentType: "audio/mpeg" });
  return result.url;
}

// Deletes files this site uploaded (images/, audio/) from Blob storage.
// Anything else — outside links, YouTube, other sites — is never touched.
// Best-effort: a failed delete only leaves an unused file behind.
export async function deleteUploadedFiles(urls: string[]): Promise<void> {
  if (!blobConfigured()) return;

  const ours = urls.filter((url) => {
    try {
      const { hostname, pathname } = new URL(url);
      return (
        hostname.endsWith(".public.blob.vercel-storage.com") &&
        (pathname.startsWith("/images/") || pathname.startsWith("/audio/"))
      );
    } catch {
      return false;
    }
  });

  if (ours.length === 0) return;
  await del(ours).catch((error) => console.error("Could not delete old files:", error));
}
