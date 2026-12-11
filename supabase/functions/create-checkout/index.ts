import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "npm:stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CREATE-CHECKOUT] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

  try {
    logStep("Function started");

    const authHeader = req.headers.get("Authorization")!;
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { userId: user.id });

    // Server-side allowlist — single source of truth for price/mode/product.
    // Mirrors src/lib/stripe-config.ts. Anything not on this list is rejected.
    const PRICE_ALLOWLIST: Record<string, { mode: "payment" | "subscription"; product_id: string; name: string }> = {
      "price_1T5Ept1sHqLtRhMjmjQKR2mY": { mode: "subscription", product_id: "prod_U3LWcSgpIvvEwb", name: "Pro Monthly" },
      "price_1T5En91sHqLtRhMjieEskxnU": { mode: "payment",      product_id: "prod_U3LUssmKAJLMjx", name: "10 Credit Pack" },
      "price_1T5Enq1sHqLtRhMji0VcN36u": { mode: "payment",      product_id: "prod_U3LUNHmWz9efkI", name: "50 Credit Pack" },
      "price_1T5EoT1sHqLtRhMj8uG8CN60": { mode: "payment",      product_id: "prod_U3LVySbsHL6Sur", name: "100 Credit Pack" },
    };

    const body = await req.json().catch(() => ({}));
    const priceId = typeof body?.priceId === "string" ? body.priceId : null;

    if (!priceId || !PRICE_ALLOWLIST[priceId]) {
      logStep("Rejected: priceId not on allowlist", { priceId });
      return new Response(
        JSON.stringify({ error: "Invalid priceId" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const allowed = PRICE_ALLOWLIST[priceId];
    const mode = allowed.mode; // derived server-side; client value ignored
    logStep("Checkout request", { priceId, mode, product: allowed.name });

    // Beta founder discount: $8 off/mo for 12 months on the Pro subscription.
    // Eligibility is re-verified server-side; the client flag is never trusted.
    const BETA_COUPON_ID = "BETA_FOUNDER_12MO";
    let betaCoupon: string | undefined;
    if (mode === "subscription") {
      const admin = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
        { auth: { persistSession: false } }
      );
      const { data: uc } = await admin
        .from("user_credits")
        .select("beta_eligible, beta_price_locked_at")
        .eq("user_id", user.id)
        .maybeSingle();
      if (uc?.beta_eligible) {
        betaCoupon = BETA_COUPON_ID;
        logStep("Beta founder discount applied", { userId: user.id });
      }
    }

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    let customerId;
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
    }
    logStep("Customer lookup", { customerId: customerId || "new" });

    const ALLOWED_ORIGINS = ["https://mycollectai.com", "https://www.mycollectai.com", "https://collectai.lovable.app"];
    const reqOrigin = req.headers.get("origin") ?? "";
    const origin = ALLOWED_ORIGINS.includes(reqOrigin) ? reqOrigin : "https://mycollectai.com";

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      customer_email: customerId ? undefined : user.email,
      line_items: [{ price: priceId, quantity: 1 }],
      mode,
      ...(betaCoupon ? { discounts: [{ coupon: betaCoupon }] } : {}),
      success_url: `${origin}/checkout/success`,
      cancel_url: `${origin}/checkout/cancel`,
      metadata: {
        user_id: user.id,
        price_id: priceId,
        product_id: allowed.product_id,
        beta_founder: betaCoupon ? "true" : "false",
      },
    });

    logStep("Checkout session created", { sessionId: session.id });

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
