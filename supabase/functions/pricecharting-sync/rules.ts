// Rules for the nightly PriceCharting price-file import. Pure, so they can be tested without the network or database.
// The function only downloads the file and slices it into whole lines; the database (pc_import_chunk) reads the columns.

export const CHUNK_CHARS = 300_000; // about 2,000 products per database call
export const MIN_KEEP = 0.9; // a file with under 90% of the stored products is treated as a broken download
export const MAX_SKIPPED = 0.01; // more than 1% unreadable lines fails the run
export const RUNNING_GRACE_MS = 20 * 60_000; // a run still marked running after this is taken as dead
export const REQUIRED_HEADERS = ["id", "product-name", "loose-price"];

export type RunRow = { status: string; started_at: string };

/** Header line plus slices that always end on a line break, so no product is cut in half. */
export function splitFile(text: string, maxChars = CHUNK_CHARS): { header: string; chunks: string[] } {
  const clean = text.replace(/^\uFEFF/, "");
  const nl = clean.indexOf("\n");
  const header = (nl < 0 ? clean : clean.slice(0, nl)).replace(/\r$/, "");
  const chunks: string[] = [];
  let start = nl < 0 ? clean.length : nl + 1;
  while (start < clean.length) {
    let end = start + maxChars >= clean.length ? -1 : clean.indexOf("\n", start + maxChars);
    if (end < 0) end = clean.length;
    const piece = clean.slice(start, end);
    if (piece.trim()) chunks.push(piece);
    start = end + 1;
  }
  return { header, chunks };
}

export function headerProblem(header: string): string | null {
  const cols = header.toLowerCase().split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
  const missing = REQUIRED_HEADERS.filter((h) => !cols.includes(h));
  return missing.length ? `Price file is missing columns: ${missing.join(", ")}` : null;
}

export function countRows(chunks: string[]): number {
  let n = 0;
  for (const c of chunks) for (const line of c.split("\n")) if (line.trim()) n++;
  return n;
}

/** Checked before anything is written: a short or empty file changes nothing. */
export function fileProblem(fileRows: number, previousRows: number): string | null {
  if (fileRows <= 0) return "Price file is empty";
  if (fileRows < previousRows * MIN_KEEP) return `Price file has ${fileRows} products, expected about ${previousRows}`;
  return null;
}

/** Checked after the last slice. */
export function importProblem(r: { fileRows: number; savedRows: number; skippedRows: number; expectedRows: number }): string | null {
  if (r.fileRows !== r.expectedRows) return `Read ${r.fileRows} of ${r.expectedRows} lines`;
  if (r.skippedRows > r.fileRows * MAX_SKIPPED) return `${r.skippedRows} of ${r.fileRows} lines could not be read`;
  if (r.savedRows <= 0) return "No prices were saved";
  return null;
}

/** One good import per UTC day; a second scheduled run only does work when the first one failed. */
export function startDecision(runs: RunRow[], now: Date, force = false): "run" | "done_today" | "in_progress" {
  if (runs.some((r) => r.status === "running" && now.getTime() - new Date(r.started_at).getTime() < RUNNING_GRACE_MS)) return "in_progress";
  if (force) return "run";
  const today = now.toISOString().slice(0, 10);
  return runs.some((r) => r.status === "ok" && r.started_at.slice(0, 10) === today) ? "done_today" : "run";
}
