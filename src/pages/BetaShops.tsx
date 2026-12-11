import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import SEO from "@/components/SEO";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Store, CheckCircle2 } from "lucide-react";
import { BETA_SHOP_OFFER, BETA_CLAIM_ERRORS, BETA_SHOP_PATH, normalizeBetaCode } from "@/lib/betaShopOffer";

export default function BetaShops() {
  const [params] = useSearchParams();
  const code = normalizeBetaCode(params.get("code"));
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const here = `${BETA_SHOP_PATH}?code=${encodeURIComponent(code)}`;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSignedIn(!!s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const status = useQuery({
    queryKey: ["beta-shop-code", code], enabled: !!code,
    queryFn: async () => { const { data, error } = await supabase.rpc("beta_shop_code_status", { p_code: code }); if (error) throw error; return data as string; },
  });
  const claim = useMutation({
    mutationFn: async () => { const { data, error } = await supabase.rpc("beta_shop_claim", { p_code: code }); if (error) throw error; return data as { ok: boolean; error?: string; beta_until?: string }; },
  });
  const result = claim.data;
  const until = result?.beta_until ? new Date(result.beta_until).toLocaleDateString() : null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEO title="Card Shop Beta — 90 Days Pro Free | MyCollectAI"
        description={`Card shops in the MyCollectAI beta get ${BETA_SHOP_OFFER.pro_days} days of Pro free plus ${BETA_SHOP_OFFER.credits} scan credits.`} path="/beta-shops" />
      <header className="container mx-auto px-4 py-4"><Link to="/" className="font-display text-xl font-bold">MyCollectAI</Link></header>
      <main className="container mx-auto px-4 pb-16">
        <section className="max-w-xl mx-auto text-center py-10">
          <Store className="w-10 h-10 text-primary mx-auto mb-4" />
          <h1 className="font-display text-4xl font-bold mb-4">Card Shop Beta</h1>
          <p className="text-lg text-muted-foreground mb-8">
            Beta shops get <strong className="text-foreground">{BETA_SHOP_OFFER.pro_days} days of Pro free</strong> and <strong className="text-foreground">{BETA_SHOP_OFFER.credits} scan credits</strong> to price cards at the counter. All we ask is honest feedback.
          </p>

          {!code && <p className="text-muted-foreground">Shop beta spots are by invitation. Use the link in your email, or <Link to="/beta-testers" className="underline">join as a beta tester</Link>.</p>}

          {code && status.data === "invalid" && <p className="text-destructive">{BETA_CLAIM_ERRORS.invalid}</p>}
          {code && status.data === "claimed" && !result?.ok && <p className="text-muted-foreground">{BETA_CLAIM_ERRORS.claimed}</p>}

          {code && status.data === "available" && !result?.ok && (
            signedIn ? (
              <Button size="lg" className="gradient-primary text-white" disabled={claim.isPending} onClick={() => claim.mutate()}>
                {claim.isPending ? "Claiming…" : "Claim my beta spot"}
              </Button>
            ) : signedIn === false ? (
              <div className="flex flex-col gap-3 items-center">
                <Button asChild size="lg" className="gradient-primary text-white"><Link to={`/auth?mode=signup&next=${encodeURIComponent(here)}`}>Create a free account to claim</Link></Button>
                <p className="text-sm text-muted-foreground">Already have one? <Link to={`/auth?next=${encodeURIComponent(here)}`} className="underline">Sign in</Link></p>
              </div>
            ) : null
          )}

          {result && !result.ok && <p className="mt-4 text-destructive">{BETA_CLAIM_ERRORS[result.error ?? ""] ?? "Something went wrong. Please try again."}</p>}
          {claim.isError && <p className="mt-4 text-destructive">Something went wrong. Please try again.</p>}
          {result?.ok && (
            <div className="rounded-2xl border border-border bg-card p-6">
              <CheckCircle2 className="w-8 h-8 text-primary mx-auto mb-2" />
              <p className="font-semibold mb-1">You're in the beta!</p>
              <p className="text-sm text-muted-foreground mb-4">Pro is on{until ? ` until ${until}` : ""} and your scan credits are added.</p>
              <Button asChild className="gradient-primary text-white"><Link to="/scan?mode=price">Scan a card</Link></Button>
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
