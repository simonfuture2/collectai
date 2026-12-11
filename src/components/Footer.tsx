import { SCANNER_PAGES } from "@/lib/scannerPages";
import { Link } from "react-router-dom";
import { isAndroidApp } from "@/lib/platform";
import collectaiLogo from "@/assets/collectai-logo.png";

const Footer = () => {
  return (
    <footer className="border-t border-border bg-card/50 mt-auto">
      <div className="container mx-auto px-4 py-10">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <img src={collectaiLogo} alt="MyCollectAI Logo" className="w-8 h-8 rounded-lg" />
              <h3 className="font-display font-bold text-gradient-primary text-lg">MyCollectAI</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              SI-powered card identification, grading, and valuation.
            </p>
          </div>

          <div>
            <h4 className="font-display font-semibold text-sm mb-3">Product</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link to="/pricing" className="hover:text-foreground transition-colors">Pricing</Link></li>
              <li><Link to="/scan" className="hover:text-foreground transition-colors">Scan</Link></li>
              <li><Link to="/watch" className="hover:text-foreground transition-colors">Watch</Link></li>
              <li><Link to="/dashboard" className="hover:text-foreground transition-colors">Dashboard</Link></li>
              {!isAndroidApp() && <li><Link to="/marketplace" className="hover:text-foreground transition-colors">Marketplace</Link></li>}
              <li><Link to="/how-it-works" className="hover:text-foreground transition-colors">How It Works</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display font-semibold text-sm mb-3">Learn</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link to="/price-check" className="hover:text-foreground transition-colors">Free Price Check</Link></li>
              {SCANNER_PAGES.map((p) => <li key={p.slug}><Link to={`/${p.slug}`} className="hover:text-foreground transition-colors">{p.label}</Link></li>)}
              <li><Link to="/beta-testers" className="hover:text-foreground transition-colors">Become a Beta Tester</Link></li>
              <li><Link to="/grading" className="hover:text-foreground transition-colors">Grading Guides</Link></li>
              <li><Link to="/blog" className="hover:text-foreground transition-colors">What's New in TCG</Link></li>
              <li><Link to="/webinar/grading" className="hover:text-foreground transition-colors">Free Grading Webinar</Link></li>
              <li><Link to="/grading/tag" className="hover:text-foreground transition-colors">TAG Grading Guide</Link></li>
              <li><Link to="/how-it-works" className="hover:text-foreground transition-colors">How It Works</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display font-semibold text-sm mb-3">Legal</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link to="/terms" className="hover:text-foreground transition-colors">Terms of Service</Link></li>
              <li><Link to="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link></li>
              <li><Link to="/refund" className="hover:text-foreground transition-colors">Refund Policy</Link></li>
              <li><Link to="/faq" className="hover:text-foreground transition-colors">FAQ</Link></li>
              <li><Link to="/about" className="hover:text-foreground transition-colors">About</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display font-semibold text-sm mb-3">Connect</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><a href="mailto:simon@mycollectai.com" className="hover:text-foreground transition-colors">simon@mycollectai.com</a></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-border pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} MyCollectAI. All rights reserved.
          </p>
          <p className="text-xs text-muted-foreground text-center">
            SI valuations are estimates and should not be treated as professional appraisals or financial advice.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
