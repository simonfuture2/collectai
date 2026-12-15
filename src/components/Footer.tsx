import { FOOTER_COLUMNS, visibleLinks } from "@/lib/siteNav";
import { Link } from "react-router-dom";
import { isAndroidApp } from "@/lib/platform";
import collectaiLogo from "@/assets/collectai-logo.png";

const Footer = () => {
  return (
    <footer className="border-t border-border bg-card/50 mt-auto">
      <div className="container mx-auto px-4 py-10">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-8 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <img src={collectaiLogo} alt="MyCollectAI Logo" className="w-8 h-8 rounded-lg" />
              <h3 className="font-display font-bold text-gradient-primary text-lg">MyCollectAI</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              SI-powered card identification, grading, and valuation.
            </p>
          </div>

          {FOOTER_COLUMNS.map((col) => (
            <div key={col.heading}>
              <h4 className="font-display font-semibold text-sm mb-3">{col.heading}</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {visibleLinks(col.links, isAndroidApp()).map((l) => <li key={l.to}><Link to={l.to} className="hover:text-foreground transition-colors">{l.label}</Link></li>)}
              </ul>
            </div>
          ))}

          <div>
            <h4 className="font-display font-semibold text-sm mb-3">Connect</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><a href="mailto:simon@mycollectai.com" className="hover:text-foreground transition-colors break-all">simon@mycollectai.com</a></li>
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
