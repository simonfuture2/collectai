// Which saved photos the admin re-crop tool may touch, and where their untouched copies live.

/** Only photos made by the scan screens: {user}/collect-{draft}/front|back.jpg and {user}/live-{time}.jpg. */
const TARGET = /^[0-9a-f-]{36}\/(collect-[0-9a-f-]{36}\/(front|back)|live-\d+)\.jpg$/;
export const isRecropPath = (path: unknown): path is string => typeof path === "string" && TARGET.test(path);

export const originalOf = (path: string) => path.replace(/\.jpg$/, "_original.jpg");

export type Target = { path: string; side: "front" | "back"; label: string };

/** One entry per photo, even when a card and a price check share it. */
export function uniqueTargets(list: Target[]): Target[] {
  const seen = new Map<string, Target>();
  for (const t of list) if (isRecropPath(t.path) && !seen.has(t.path)) seen.set(t.path, t);
  return [...seen.values()];
}
