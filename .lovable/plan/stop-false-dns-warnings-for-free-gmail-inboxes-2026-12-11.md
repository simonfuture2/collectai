# Stop false DNS warnings for free Gmail inboxes

## Why the warning appears
mycollectaiteam@gmail.com is on gmail.com, a domain Google owns. You can't add DKIM or DMARC records to it, and you don't need to. Google signs every Gmail message with its own DKIM key and sets gmail.com's DMARC itself. Our health check looks for DKIM keys under a few common names, finds none for gmail.com, and then tells you to fix something you have no way of changing.

There's nothing to do in Gmail or in DNS.

## Change
- Cold inbox health checks treat free email providers (gmail.com, googlemail.com, outlook.com, hotmail.com, yahoo.com, icloud.com) as "Managed by provider". SPF, DKIM, DMARC and MX show as OK, and the DNS fix tips go away.
- In their place the card shows one note: "Free Gmail inbox: Google handles sending authentication. Keep daily volume low (about 20–30 cold emails). For more volume, move to a separate lookalike domain on Google Workspace, where you add these records yourself."
- Custom domains are still checked the same way as now.

## Technical details
- `supabase/functions/_shared/deliverability.ts`: add a `FREE_PROVIDER_DOMAINS` set and an `isFreeProviderDomain()` helper. Give `adviseDns` a `managed` flag (or call it early) that returns all OK plus the provider note.
- `supabase/functions/email-health/index.ts`: skip the DNS lookups for free-provider domains and pass the flag through.
- `EmailHealthCard.tsx`: show a "Managed by provider" badge.
- Add a test in `deliverability.test.mts` that gmail.com returns no DKIM or DMARC fixes and a custom domain still does. Then redeploy `email-health`.
