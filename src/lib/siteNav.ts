// The only source of public menu and footer links: header, phone menu and footer all render from here.
import { SCANNER_PAGES } from "./scannerPages";

export interface NavLink { label: string; to: string; webOnly?: boolean }
export interface NavGroup { heading: string; links: NavLink[] }

export const SCANNER_LINKS: NavLink[] = [
  { label: "Free Price Check", to: "/price-check" },
  ...SCANNER_PAGES.map((p) => ({ label: p.label, to: `/${p.slug}` })),
];

export const RESOURCE_GROUPS: NavGroup[] = [
  { heading: "Learn", links: [
    { label: "How It Works", to: "/how-it-works" },
    { label: "Grading Guides", to: "/grading" },
    { label: "Free Grading Webinar", to: "/webinar/grading" },
    { label: "FAQ", to: "/faq" },
  ] },
  { heading: "Watch", links: [{ label: "Videos", to: "/watch" }] },
  { heading: "More", links: [
    { label: "Become a Beta Tester", to: "/beta-testers" },
    { label: "Verify a certificate", to: "/verify" },
    { label: "Marketplace", to: "/marketplace", webOnly: true },
  ] },
];

export const TOP_LINKS: NavLink[] = [
  { label: "Blog", to: "/blog" },
  { label: "Pricing", to: "/pricing" },
  { label: "Partners", to: "/partners" },
];

export const FOOTER_COLUMNS: NavGroup[] = [
  { heading: "Product", links: [
    { label: "Scan", to: "/scan" },
    { label: "Pricing", to: "/pricing" },
    { label: "Dashboard", to: "/dashboard" },
    { label: "Marketplace", to: "/marketplace", webOnly: true },
    { label: "Videos", to: "/watch" },
  ] },
  { heading: "Scanners", links: SCANNER_LINKS },
  { heading: "Learn", links: [
    { label: "How It Works", to: "/how-it-works" },
    { label: "Grading Guides", to: "/grading" },
    { label: "Free Grading Webinar", to: "/webinar/grading" },
    { label: "Blog", to: "/blog" },
    { label: "FAQ", to: "/faq" },
  ] },
  { heading: "Company", links: [
    { label: "About", to: "/about" },
    { label: "Partners", to: "/partners" },
    { label: "Become a Beta Tester", to: "/beta-testers" },
    { label: "Verify a certificate", to: "/verify" },
  ] },
  { heading: "Legal", links: [
    { label: "Terms of Service", to: "/terms" },
    { label: "Privacy Policy", to: "/privacy" },
    { label: "Refund Policy", to: "/refund" },
  ] },
];

/** Hide web-only links (Marketplace) inside the Android app. */
export const visibleLinks = (links: NavLink[], android: boolean) => links.filter((l) => !(android && l.webOnly));

/** Every link in the header menus, in display order. */
export const headerLinks = (): NavLink[] => [...SCANNER_LINKS, ...RESOURCE_GROUPS.flatMap((g) => g.links), ...TOP_LINKS];
