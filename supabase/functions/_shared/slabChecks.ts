// Slab checks that need the network or the database: PSA's cert record and "already in this collection".
// Runs only in edge functions; the PSA token never reaches the browser.
// deno-lint-ignore-file no-explicit-any
import { mergePsaRecord, type PsaRecord, type SlabRead } from "./slabLabel.ts";

/** PSA's record for a cert, or null when no token is set, the cert is unknown or PSA can't be reached. */
export async function fetchPsaCert(cert: string): Promise<PsaRecord | null> {
  const token = Deno.env.get("PSA_API_TOKEN");
  if (!token || !/^\d{5,12}$/.test(cert)) return null;
  try {
    const res = await fetch(`https://api.psacard.com/publicapi/cert/GetByCertNumber/${cert}`, {
      headers: { Authorization: `bearer ${token}` }, signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) { console.error(`[psa-cert] status ${res.status} for cert ${cert}`); await res.body?.cancel(); return null; }
    const body = await res.json();
    const rec = body?.PSACert;
    return rec && typeof rec === "object" && String(rec.CertNumber ?? "").replace(/\D/g, "").replace(/^0+/, "") === cert.replace(/^0+/, "") ? rec as PsaRecord : null;
  } catch (e) {
    console.error("[psa-cert] lookup failed", (e as Error)?.message);
    return null;
  }
}

export async function findOwnedSlab(admin: any, userId: string, slab: SlabRead): Promise<string | null> {
  if (!slab.cert_number || slab.company === "other") return null;
  const { data, error } = await admin.from("cards").select("id").eq("user_id", userId)
    .eq("grading_company", slab.company).eq("grading_cert_number", slab.cert_number).limit(1);
  if (error) { console.error("[slab] owned check failed", error.message); return null; }
  return data?.[0]?.id ?? null;
}

/** PSA record (when a token is set) wins over the read; then the same company + cert is looked for in this user's cards. */
export async function checkSlab(admin: any, userId: string, slab: SlabRead, tag: string): Promise<{ slab: SlabRead; duplicateCardId: string | null }> {
  let next = slab;
  if (slab.company === "PSA" && slab.cert_number) {
    const rec = await fetchPsaCert(slab.cert_number);
    if (rec) {
      const merged = mergePsaRecord(slab, rec);
      next = merged.slab;
      if (merged.mismatches.length) console.warn(`[${tag}] PSA record differs from the label read for cert ${slab.cert_number}: ${merged.mismatches.join("; ")}`);
    }
  }
  return { slab: next, duplicateCardId: await findOwnedSlab(admin, userId, next) };
}
