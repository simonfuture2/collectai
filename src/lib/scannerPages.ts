// Search landing pages for card scanner queries. Facts only: no invented accuracy, reviews or counts.
export const SCAN_NEXT = "/scan?mode=price";
export const scannerSignupUrl = () => `/auth?mode=signup&next=${encodeURIComponent(SCAN_NEXT)}`;
export const scannerSigninUrl = () => `/auth?next=${encodeURIComponent(SCAN_NEXT)}`;
export const PLAY_URL = "https://play.google.com/store/apps/details?id=www.mycollectai.com";

export interface ScannerPage { slug: string; label: string; title: string; description: string; h1: string; intro: string; faqs: { q: string; a: string }[] }

const priceFaq = { q: "Where do the prices come from?", a: "Values come from PriceCharting, updated daily, covering ungraded and graded prices (PSA, BGS, CGC and more). If we can't find a match, we say so instead of guessing a price." };
const freeFaq = { q: "Is it free?", a: "Yes. Price checks are free with a free MyCollectAI account and don't use credits. A full analysis with condition notes and grading advice is optional." };
const howFaq = { q: "How does the scanner match my card?", a: "It reads the card name, set and number from your photo and shows the closest matches, with parallels side by side, so you can pick the exact version." };
const appFaq = { q: "Is there an app?", a: "Yes. MyCollectAI works in any phone or computer browser, and there's an Android app on Google Play." };

export const SCANNER_PAGES: ScannerPage[] = [
  { slug: "pokemon-card-scanner", label: "Pokémon Card Scanner", title: "Pokémon Card Scanner — Free Photo Price Check | MyCollectAI",
    description: "Scan a Pokémon card with your phone and see its ungraded and graded values from PriceCharting in seconds. Free with a free account.",
    h1: "Pokémon Card Scanner", intro: "Point your camera at a Pokémon card, raw, sleeved, in a toploader or slabbed, and MyCollectAI finds the card and shows what it's worth.",
    faqs: [howFaq, priceFaq, freeFaq, { q: "Does it work on older and Japanese Pokémon cards?", a: "It reads the name, set and number printed on the card. When several versions match, you see them side by side and pick the right one." }, appFaq] },
  { slug: "pokemon-card-value", label: "Pokémon Card Value Checker", title: "How Much Is My Pokémon Card Worth? Free Value Checker | MyCollectAI",
    description: "Find out how much your Pokémon card is worth. Scan it for free and see ungraded and PSA/BGS/CGC graded values from PriceCharting.",
    h1: "Pokémon Card Value Checker", intro: "Wondering how much your Pokémon card is worth? Take a photo and see its ungraded value plus what it could be worth graded.",
    faqs: [{ q: "How much is my Pokémon card worth?", a: "It depends on the exact card, version and condition. Scan it and you'll see its current ungraded price and graded prices from PriceCharting." }, priceFaq, { q: "Should I get my card graded?", a: "Compare the ungraded and graded values shown after the scan. Our grading guides explain the main grading companies and costs." }, freeFaq, appFaq] },
  { slug: "sports-card-scanner", label: "Sports Card Scanner", title: "Sports Card Scanner — Free Value Check | MyCollectAI",
    description: "Scan baseball, basketball, football and other sports cards and see their values from SportsCardsPro/PriceCharting. Free with a free account.",
    h1: "Sports Card Scanner", intro: "Scan baseball, basketball, football, hockey and soccer cards, raw or slabbed, and see what they're worth.",
    faqs: [howFaq, { q: "Where do sports card prices come from?", a: "Sports card values come from PriceCharting's sports card data (SportsCardsPro), updated daily, with ungraded and graded prices." }, { q: "Can it tell parallels and refractors apart?", a: "When several versions of a card match, you see them side by side so you can pick the exact parallel." }, freeFaq, appFaq] },
  { slug: "one-piece-card-scanner", label: "One Piece Card Scanner", title: "One Piece Card Scanner — Free Price Check | MyCollectAI",
    description: "Scan One Piece TCG cards and see their ungraded and graded values from PriceCharting in seconds. Free with a free account.",
    h1: "One Piece Card Scanner", intro: "Scan One Piece TCG cards, including alt arts and parallels, and see what each one is worth.",
    faqs: [howFaq, priceFaq, { q: "Does it handle alternate arts?", a: "When a card has several versions, the closest matches are shown side by side so you can pick the exact one." }, freeFaq, appFaq] },
  { slug: "card-scanner-app", label: "Card Scanner App", title: "Card Scanner App for Pokémon, Sports & TCG Cards | MyCollectAI",
    description: "A card scanner app for Pokémon, One Piece, Magic, Yu-Gi-Oh!, Lorcana and sports cards. Scan, see values from PriceCharting and save your collection.",
    h1: "Card Scanner App", intro: "One app for Pokémon, One Piece, Magic, Yu-Gi-Oh!, Lorcana and sports cards. Scan a card, see its value and save it to your collection.",
    faqs: [appFaq, { q: "Which cards does it support?", a: "Pokémon, One Piece, Magic: The Gathering, Yu-Gi-Oh!, Lorcana and sports cards, plus coins and comics in your collection." }, priceFaq, freeFaq, howFaq] },
];

export const scannerPageBySlug = (slug: string) => SCANNER_PAGES.find((p) => p.slug === slug);
