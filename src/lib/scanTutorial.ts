// Scan tutorials (pure): the cards, button labels and where the "Don't show this again" choice is kept.
// The choice lives on the user's profile so it follows them across devices; the device is only a fallback.
export type TutorialMode = "price" | "collect";
export type TutorialPicture = "frame" | "shutter" | "price" | "tray" | "table" | "front" | "flip" | "grade";
export type TutorialColumn = "tutorial_price_check_hidden" | "tutorial_collect_hidden";

export const TUTORIALS: Record<TutorialMode, { title: string; column: TutorialColumn; lsKey: string; cards: { text: string; picture: TutorialPicture }[] }> = {
  price: {
    title: "How Price Check works",
    column: "tutorial_price_check_hidden",
    lsKey: "tutorial_price_check_hidden",
    cards: [
      { text: "Put one card inside the box. Front side up.", picture: "frame" },
      { text: "Tap the big round button.", picture: "shutter" },
      { text: "We'll tell you the card and its price. If it's not right, tap the right one below.", picture: "price" },
      { text: "You can save up to 5 cards here. Tap the arrow to add them to your collection.", picture: "tray" },
    ],
  },
  collect: {
    title: "How Add to Collection works",
    column: "tutorial_collect_hidden",
    lsKey: "tutorial_collect_hidden",
    cards: [
      { text: "Put your card on a flat table in a bright room.", picture: "table" },
      { text: "Take a photo of the front.", picture: "front" },
      { text: "Flip it over and take a photo of the back.", picture: "flip" },
      { text: "We check both photos, add your card, then study it for a grade.", picture: "grade" },
    ],
  },
};

export const TUTORIAL_MODES = Object.keys(TUTORIALS) as TutorialMode[];
export const SKIP_LABEL = "Skip";
export const BACK_LABEL = "Back";
export const HIDE_LABEL = "Don't show this again";

/** The first card has no Back; the last card says "Let's go!" instead of "Next". */
export function tutorialButtons(index: number, count: number): { back: boolean; next: "Next" | "Let's go!" } {
  return { back: index > 0, next: index >= count - 1 ? "Let's go!" : "Next" };
}

/** The tutorial opens by itself until the user turns on "Don't show this again". */
export const shouldAutoShow = (hidden: boolean) => !hidden;

/** "Show scan tips" in settings is on while at least one tutorial still shows. */
export const scanTipsOn = (hidden: Record<TutorialMode, boolean>) => TUTORIAL_MODES.some(m => !hidden[m]);

export type DeviceStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/** Profile access: read returns null and write returns false when the profile can't be reached. */
export type ProfileStore = {
  read(userId: string): Promise<Partial<Record<TutorialColumn, boolean>> | null>;
  write(userId: string, patch: Partial<Record<TutorialColumn, boolean>>): Promise<boolean>;
};

const deviceRead = (device: () => DeviceStore, key: string): boolean => {
  try { return device().getItem(key) === "1"; } catch { return false; }
};
const deviceWrite = (device: () => DeviceStore, key: string, hidden: boolean) => {
  try { if (hidden) device().setItem(key, "1"); else device().removeItem(key); } catch { /* storage unavailable */ }
};

/** Signed-in: the profile decides. No user, or the profile can't be read: this device decides. */
export async function readHidden(profile: ProfileStore, device: () => DeviceStore, userId: string | null, mode: TutorialMode): Promise<boolean> {
  const t = TUTORIALS[mode];
  if (userId) {
    const row = await profile.read(userId).catch(() => null);
    if (row) return !!row[t.column];
  }
  return deviceRead(device, t.lsKey);
}

/** Saves the choice for the given tutorials; returns where it ended up. */
export async function writeHidden(profile: ProfileStore, device: () => DeviceStore, userId: string | null, modes: TutorialMode[], hidden: boolean): Promise<"profile" | "device"> {
  const patch: Partial<Record<TutorialColumn, boolean>> = {};
  for (const m of modes) patch[TUTORIALS[m].column] = hidden;
  const saved = userId ? await profile.write(userId, patch).catch(() => false) : false;
  // A saved profile makes any older device note stale, so clear it; otherwise the device remembers.
  for (const m of modes) deviceWrite(device, TUTORIALS[m].lsKey, saved ? false : hidden);
  return saved ? "profile" : "device";
}
