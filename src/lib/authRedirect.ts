import { isAndroidApp } from "@/lib/platform";

export const PUBLIC_SITE = "https://mycollectai.com";

/** Base address for links in auth emails. The Android app's own address is not an allowed return address, so it uses the public site. */
export function authRedirectBase(android: boolean = isAndroidApp(), origin: string = window.location.origin): string {
  return android ? PUBLIC_SITE : origin;
}

/** True when the URL hash says an email link was expired or already used. */
export function isExpiredLinkHash(hash: string): boolean {
  return /error_code=otp_expired|error=access_denied/.test(hash);
}
