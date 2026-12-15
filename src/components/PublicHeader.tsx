import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/components/ThemeToggle";
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetClose } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { isAndroidApp } from "@/lib/platform";
import { SCANNER_LINKS, RESOURCE_GROUPS, TOP_LINKS, visibleLinks } from "@/lib/siteNav";
import collectaiLogo from "@/assets/collectai-logo.png";

interface PublicHeaderProps { signinTo?: string; signupTo?: string }

const linkCls = "text-sm text-muted-foreground hover:text-foreground transition-colors";
const triggerCls = `inline-flex items-center gap-1 ${linkCls} focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded`;

/** Shared top bar for every public page; links come from src/lib/siteNav.ts. */
const PublicHeader = ({ signinTo = "/auth", signupTo = "/auth?mode=signup" }: PublicHeaderProps) => {
  const android = isAndroidApp();
  const { pathname } = useLocation();
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setSignedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);

  const groups = RESOURCE_GROUPS.map((g) => ({ ...g, links: visibleLinks(g.links, android) }));
  const current = (to: string) => (pathname === to ? "page" as const : undefined);

  return (
    <header className="container mx-auto px-4 py-5 flex justify-between items-center gap-4 relative z-10">
      <Link to="/" className="flex shrink-0 items-center gap-2">
        <img src={collectaiLogo} alt="MyCollectAI Logo" width={40} height={40} className="w-10 h-10 rounded-lg" />
        <span className="text-2xl font-display font-bold text-gradient-primary">MyCollectAI</span>
      </Link>
      <div className="flex items-center gap-2 sm:gap-4">
        <nav aria-label="Main" className="hidden lg:flex items-center gap-5">
          <DropdownMenu>
            <DropdownMenuTrigger className={triggerCls}>Scanners <ChevronDown className="w-3.5 h-3.5" /></DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-60">
              {SCANNER_LINKS.map((l) => <DropdownMenuItem key={l.to} asChild><Link to={l.to}>{l.label}</Link></DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger className={triggerCls}>Resources <ChevronDown className="w-3.5 h-3.5" /></DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              {groups.map((g, i) => (
                <div key={g.heading}>
                  {i > 0 && <DropdownMenuSeparator />}
                  <DropdownMenuLabel className="text-xs text-muted-foreground">{g.heading}</DropdownMenuLabel>
                  {g.links.map((l) => <DropdownMenuItem key={l.to} asChild><Link to={l.to}>{l.label}</Link></DropdownMenuItem>)}
                </div>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {TOP_LINKS.map((l) => <Link key={l.to} to={l.to} aria-current={current(l.to)} className={`${linkCls} aria-[current=page]:text-foreground aria-[current=page]:font-medium`}>{l.label}</Link>)}
        </nav>
        <ThemeToggle />
        {signedIn ? (
          <Link to="/dashboard" className="hidden sm:inline-flex"><Button className="gradient-primary text-white">Dashboard</Button></Link>
        ) : (
          <>
            <Link to={signinTo} className="hidden sm:inline-flex"><Button variant="outline" className="border-primary/50 hover:bg-primary/10">Sign In</Button></Link>
            <Link to={signupTo} className="hidden sm:inline-flex"><Button className="gradient-primary text-white">Sign up free</Button></Link>
          </>
        )}
        <Sheet>
          <SheetTrigger asChild className="lg:hidden">
            <Button variant="ghost" size="icon" aria-label="Open menu"><Menu className="w-5 h-5" /></Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-72 overflow-y-auto">
            <SheetTitle className="text-lg font-display font-bold text-gradient-primary">Menu</SheetTitle>
            <nav aria-label="Menu" className="flex flex-col gap-5 mt-6">
              {signedIn
                ? <SheetClose asChild><Link to="/dashboard"><Button className="w-full gradient-primary text-white">Dashboard</Button></Link></SheetClose>
                : <SheetClose asChild><Link to={signupTo}><Button className="w-full gradient-primary text-white">Sign up free</Button></Link></SheetClose>}
              <div className="flex flex-col gap-3">
                {TOP_LINKS.map((l) => <SheetClose key={l.to} asChild><Link to={l.to} className="text-base font-medium text-foreground hover:text-primary transition-colors">{l.label}</Link></SheetClose>)}
              </div>
              {[{ heading: "Scanners", links: SCANNER_LINKS }, ...groups].map((g) => (
                <div key={g.heading} className="flex flex-col gap-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.heading}</p>
                  {g.links.map((l) => <SheetClose key={l.to} asChild><Link to={l.to} className="text-base text-foreground hover:text-primary transition-colors">{l.label}</Link></SheetClose>)}
                </div>
              ))}
              {!signedIn && <SheetClose asChild><Link to={signinTo}><Button variant="outline" className="w-full">Sign In</Button></Link></SheetClose>}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
};

export default PublicHeader;
