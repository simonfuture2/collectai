import { Link } from "react-router-dom";
import SEO from "@/components/SEO";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import ScanShowcase from "@/components/social/ScanShowcase";
import PromoVideoCard from "@/components/social/PromoVideoCard";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { FlaskConical, Smartphone, Globe, MessageSquare, Camera, Sparkles } from "lucide-react";
import { BETA_OFFER } from "@/lib/stripe-config";
import { PLAY_URL } from "@/lib/scannerPages";

export const PLAY_TEST_OPTIN_URL = "https://play.google.com/apps/testing/www.mycollectai.com";
const NEXT = "/scan?mode=price";
const signup = `/auth?mode=signup&next=${encodeURIComponent(NEXT)}`;
const signin = `/auth?next=${encodeURIComponent(NEXT)}`;

const asks = [
  { icon: Camera, text: "Scan a few of your cards: Pokémon, sports, One Piece or other TCGs." },
  { icon: MessageSquare, text: "Tell us what worked, what didn't, and what you wish it did." },
  { icon: Smartphone, text: "On Android, keep the test app installed for at least 14 days." },
];

const faqs = [
  { q: "Is being a beta tester free?", a: `Yes. Beta testers get ${BETA_OFFER.trial_days} days of full Pro access free. After that you can stay on the free plan or keep Pro at the Beta Founder price of $${BETA_OFFER.price}/mo for ${BETA_OFFER.months} months.` },
  { q: "Which phones can I test on?", a: "Any phone or computer with a web browser. Android users can also join the Google Play test of the app." },
  { q: "How do I join the Android app test?", a: "Use the same Google account on your phone: open the tester opt-in link, tap Become a tester, then install MyCollectAI from Google Play." },
  { q: "Can I stop testing?", a: "Any time. Uninstall the app or leave the test from the opt-in page. Your free account stays." },
];

export default function BetaTesters() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEO title="App Tester Wanted — Become a Beta Tester | MyCollectAI"
        description={`Become a beta tester for MyCollectAI, a new card scanning app. Get ${BETA_OFFER.trial_days} days of Pro free on the web or Android and help shape the app.`}
        path="/beta-testers" />
      <header className="container mx-auto px-4 py-4 flex items-center justify-between">
        <Link to="/" className="font-display text-xl font-bold">MyCollectAI</Link>
        <Link to={signin} className="text-sm underline underline-offset-4">Sign in</Link>
      </header>
      <main className="container mx-auto px-4 pb-16">
        <section className="max-w-3xl mx-auto text-center py-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-sm mb-4">
            <FlaskConical className="w-4 h-4 text-primary" /> Beta testers wanted
          </div>
          <h1 className="font-display text-4xl md:text-5xl font-bold mb-4">Become a Beta Tester for a New Card Scanning App</h1>
          <p className="text-lg text-muted-foreground mb-8">
            MyCollectAI is a new app that tells you what your trading cards are worth from a photo. Try it early, get {BETA_OFFER.trial_days} days of Pro free, and help us make it better.
          </p>
          <div className="grid sm:grid-cols-2 gap-4 text-left">
            <div className="rounded-2xl border border-border bg-card p-5">
              <Globe className="w-7 h-7 text-primary mb-3" />
              <h2 className="font-display text-xl font-semibold mb-1">Test on the web</h2>
              <p className="text-sm text-muted-foreground mb-4">Works in any phone or computer browser.</p>
              <Button asChild className="w-full gradient-primary text-white"><Link to={signup}>Join the beta free</Link></Button>
            </div>
            <div className="rounded-2xl border border-border bg-card p-5">
              <Smartphone className="w-7 h-7 text-primary mb-3" />
              <h2 className="font-display text-xl font-semibold mb-1">Test the Android app</h2>
              <p className="text-sm text-muted-foreground mb-4">1. Tap Become a tester. 2. Install from Google Play.</p>
              <div className="flex flex-col gap-2">
                <Button asChild variant="outline"><a href={PLAY_TEST_OPTIN_URL} target="_blank" rel="noopener noreferrer">1. Become a tester</a></Button>
                <Button asChild variant="outline"><a href={PLAY_URL} target="_blank" rel="noopener noreferrer">2. Get it on Google Play</a></Button>
              </div>
            </div>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            <Sparkles className="inline w-4 h-4 mr-1 text-primary" />
            {BETA_OFFER.note}
          </p>
        </section>

        <ScanShowcase />

        <section className="max-w-4xl mx-auto py-12 grid md:grid-cols-[1fr_280px] gap-8 items-start">
          <div>
            <h2 className="font-display text-3xl font-bold mb-6">What we ask of testers</h2>
            <ul className="space-y-4">
              {asks.map(({ icon: Icon, text }) => (
                <li key={text} className="flex gap-3 rounded-2xl border border-border bg-card p-4">
                  <Icon className="w-6 h-6 text-primary shrink-0" /><span>{text}</span>
                </li>
              ))}
            </ul>
          </div>
          <PromoVideoCard />
        </section>

        <section className="max-w-3xl mx-auto py-8">
          <h2 className="font-display text-3xl font-bold mb-4">Questions</h2>
          <Accordion type="single" collapsible>
            {faqs.map((f) => (
              <AccordionItem key={f.q} value={f.q}>
                <AccordionTrigger>{f.q}</AccordionTrigger>
                <AccordionContent>{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <p className="mt-6 text-sm text-muted-foreground">Own a card shop? <Link to="/beta-shops" className="underline underline-offset-4">See the shop beta</Link>.</p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
