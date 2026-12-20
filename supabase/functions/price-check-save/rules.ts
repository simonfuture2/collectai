// Save rules for price-check-save. The card row builder is shared with collect-add.
export { priceOnlyCardRow, type SavedCandidate } from "../_shared/priceOnlyCard.ts";

export function savePhotoError(
  userId: string,
  backImagePath?: string,
  frontOnly = false,
  scanPurpose: "collection" | "insight" = "collection",
): "needsBack" | "invalidBack" | null {
  const insightFrontOnly = frontOnly && scanPurpose === "insight";
  if (!backImagePath) return insightFrontOnly ? null : "needsBack";
  return backImagePath.startsWith(`${userId}/`) && !backImagePath.includes("..") ? null : "invalidBack";
}

