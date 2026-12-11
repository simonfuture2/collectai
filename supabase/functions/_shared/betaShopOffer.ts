// Card shop beta promotion: one place for the offer numbers and claim link.
// SQL mirror: beta_shop_claim() grants the same 90 days / 100 credits.
export const BETA_SHOP_OFFER = { pro_days: 90, credits: 100 } as const;
export const BETA_SHOP_PATH = "/beta-shops";
export const normalizeBetaCode = (code: string | null | undefined) => String(code ?? "").trim().toUpperCase();
export const isBetaCode = (code: string | null | undefined) => /^[0-9A-F]{8}$/.test(normalizeBetaCode(code));
export const betaClaimLink = (base: string, code: string) =>
  `${base.replace(/\/+$/, "")}${BETA_SHOP_PATH}?code=${encodeURIComponent(normalizeBetaCode(code))}`;
/** New beta end: never shortens a longer beta the account already has. */
export function betaShopUntil(now: Date, existing?: string | null): Date {
  const grant = new Date(now.getTime() + BETA_SHOP_OFFER.pro_days * 86_400_000);
  const cur = existing ? new Date(existing) : null;
  return cur && cur > grant ? cur : grant;
}
export const BETA_CLAIM_ERRORS: Record<string, string> = {
  sign_in: "Please sign in to claim your beta spot.",
  confirm_email: "Please confirm your email address first, then come back to this link.",
  invalid: "This beta link isn't valid. Check the link in your email.",
  claimed: "This beta spot has already been claimed.",
  account_used: "This account has already claimed a shop beta spot.",
};
