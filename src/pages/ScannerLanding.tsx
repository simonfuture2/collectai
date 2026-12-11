import { Link } from "react-router-dom";
import SEO from "@/components/SEO";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import ScanShowcase from "@/components/social/ScanShowcase";
import PromoVideoCard from "@/components/social/PromoVideoCard";
import PriceChartingAttribution from "@/components/PriceChartingAttribution";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Camera, Layers, Tag, BadgeDollarSign, Smartphone } from "lucide-react";
import { SCANNER_PAGES, scannerPageBySlug, scannerSignupUrl, scannerSigninUrl, PLAY_URL } from "@/lib/scannerPages";
import NotFound from "./NotFound";

const steps = [
  { icon: Camera, title: "Scan your card", text: "Take a picture of your card: raw, sleeved, in a toploader or slabbed." },
  { icon: Layers, title: "We find the match", text: "We read the name, set and number and show the closest matches, with parallels side by side." },
  { icon: BadgeDollarSign, title: "See the value", text: "Get the ungraded price plus graded values (PSA, BGS, CGC and more) from PriceCharting." },
  { icon: Tag, title: "Save it free", text: "Add the card to your collection at no cost, and run a full analysis later if you want one." },
];

export default function ScannerLanding({ slug }: { slug: string }) {
  const page = scannerPageBySlug(slug);
  if (!page) return <NotFound />;
  const url = `https://mycollectai.com/${page.slug}`;
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEO title={page.title} description={page.description} path={`/${page.slug}`}
        jsonLd={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: "MyCollectAI", item: "https://mycollectai.com/" },
          { "@type": "ListItem", position: 2, name: page.label, item: url }] }} />
      <header className="container mx-auto px-4 py-4 flex items-center justify-between">
        <Link to="/" className="font-display text-xl font-bold">MyCollectAI</Link>
        <Link to={scannerSigninUrl()} className="text-sm underline underline-offset-4">Sign in</Link>
      </header>
      <main className="container mx-auto px-4 pb-16">
        <section className="max-w-3xl mx-auto text-center py-10">
          <h1 className="font-display text-4xl md:text-5xl font-bold mb-4">{page.h1}</h1>
          <p className="text-lg text-muted-foreground mb-8">{page.intro} Price checks are free with a free account.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button asChild size="lg" className="gradient-primary text-lg px-8 py-7 rounded-xl">
              <Link to={scannerSignupUrl()}><Camera className="mr-2 w-6 h-6" /> Scan a card free</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="text-lg px-8 py-7 rounded-xl">
              <a href={PLAY_URL} target="_blank" rel="noopener noreferrer"><Smartphone className="mr-2 w-5 h-5" /> Get it on Google Play</a>
            </Button>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Already have an account? <Link to={scannerSigninUrl()} className="underline underline-offset-4">Sign in</Link>
          </p>
        </section>

        <ScanShowcase />

        <section className="max-w-4xl mx-auto py-12 grid md:grid-cols-[1fr_280px] gap-8 items-start">
          <div>
            <h2 className="font-display text-3xl font-bold mb-6">How a scan works</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {steps.map(({ icon: Icon, title, text }) => (
                <div key={title} className="rounded-2xl border border-border bg-card p-5">
                  <Icon className="w-7 h-7 text-primary mb-3" />
                  <h3 className="font-display text-lg font-semibold mb-1">{title}</h3>
                  <p className="text-muted-foreground text-sm">{text}</p>
                </div>
              ))}
            </div>
          </div>
          <PromoVideoCard />
        </section>

        <section className="max-w-3xl mx-auto py-6">
          <h2 className="font-display text-2xl font-bold mb-4">Common questions</h2>
          <Accordion type="single" collapsible className="space-y-2">
            {page.faqs.map((f, i) => (
              <AccordionItem key={f.q} value={`q-${i}`} className="bg-card border border-border rounded-xl px-4">
                <AccordionTrigger className="text-left font-display font-semibold hover:no-underline">{f.q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <div className="mt-4"><PriceChartingAttribution /></div>
        </section>

        <section className="max-w-3xl mx-auto py-8">
          <h2 className="font-display text-xl font-bold mb-3">More scanners and guides</h2>
          <ul className="flex flex-wrap gap-2 text-sm">
            {SCANNER_PAGES.filter((p) => p.slug !== page.slug).map((p) => (
              <li key={p.slug}><Link to={`/${p.slug}`} className="inline-block rounded-full border border-border px-3 py-1 hover:bg-muted">{p.label}</Link></li>
            ))}
            <li><Link to="/price-check" className="inline-block rounded-full border border-border px-3 py-1 hover:bg-muted">Free Price Check</Link></li>
            <li><Link to="/grading" className="inline-block rounded-full border border-border px-3 py-1 hover:bg-muted">Grading Guides</Link></li>
          </ul>
        </section>

        <section className="text-center py-10">
          <Button asChild size="lg" className="gradient-primary px-8 rounded-xl">
            <Link to={scannerSignupUrl()}>Scan your cards free · sign up</Link>
          </Button>
        </section>
      </main>
      <Footer />
    </div>
  );
}
