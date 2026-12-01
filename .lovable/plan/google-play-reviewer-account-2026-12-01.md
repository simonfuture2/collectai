# Google Play reviewer account

## Goal
A working sign-in for Google's review team that opens the full app, plus the exact text to paste into Play Console's App access form.

## Steps
1. Use an inbox Simon can actually read, so the confirmation email arrives: `mycollectaiteam+review@gmail.com` (it delivers to Mycollectaiteam@gmail.com). `google-review@mycollectai.com` is used only if that mailbox really exists.
2. Sign up that account through the normal sign-up page in a browser, with the password Simon chooses for the form (typed by Simon in Project Settings → Secrets or in the form, never saved in project files).
3. Simon clicks the confirmation link in the Gmail inbox (accounts are never confirmed by editing them behind the scenes).
4. Give the account Pro access and a pack of scan credits so reviewers never hit a limit or paywall.
5. Sign in as the reviewer in the preview and check: Scan, Price Check, Collection, and Profile all open; no admin areas visible.
6. Update the listing kit's App access section with the final email, and tell Simon what to paste into Play Console (name, email, password, "No other info needed").

## Technical details
- Pro + credits: one data update on the reviewer's profile row (plan `pro`, extra credits), marked so partner/Stripe logic leaves it alone.
- No admin role for this account.
- Browser check signs in with the real credentials, held only in the shell environment.
