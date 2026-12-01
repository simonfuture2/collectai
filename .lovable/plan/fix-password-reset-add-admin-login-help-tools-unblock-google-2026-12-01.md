# Fix password reset, add admin login-help tools, unblock Google-only testers

## What is going wrong (confirmed)
- The reset email asks to return to "this app's address + /reset-password". Inside the Android app that address is the phone's internal app address, which is not on the allowed list, so the link falls back to the main site address: the homepage. Nothing on the homepage notices the reset link, so no new-password form appears.
- The sign-in log also shows a reset link failing as "invalid or expired" — links work once and expire; the page shows no message when that happens.
- The admin area has credit, plan and admin tools, but nothing for passwords or sign-in links.
- techbatrony@gmail.com is already an admin, so the new tools will be available to that account automatically.

## Changes
1. Reset links always land on https://mycollectai.com/reset-password (on web and in the Android app), so they never fall back to the homepage.
2. Safety net: if a reset link ever lands on any other page, the app sends the person to the new-password page automatically.
3. New-password page: shows New password + Confirm password, and a clear "This link has expired — send a new one" message with a resend button instead of a blank screen.
4. "Email me a sign-in link" option on the sign-in screen (password-free sign-in by email). On web it signs straight in; for the Android app the person sets a password from that link and then signs in on the phone.
5. Admin → Users → open a person, new "Login help" box:
   - Send password reset email
   - Send sign-in link
   - Set a temporary password (shown once, for you to pass to the tester; they can change it later)
   - Shows how the person signed up (Google, email or both) so you know why they can't log in
   Every action is checked server-side as admin and recorded in the admin audit log.
6. robotmj2013@gmail.com: once built, you use "Set a temporary password" (or send a reset email). They then sign in on Android with that Gmail + password — same account, same collection.
7. Android sign-in screen: hide the Google button there (it can't work in this version) and show "Signed up with Google? Tap Forgot password to set one."

## Later (not in this update)
- Real Google Sign-In inside the Android app needs a native Google sign-in add-on and a new app bundle upload; planned as a separate update.

## Technical details
- Auth.tsx / ResetPassword.tsx: redirect base = isAndroidApp() ? "https://mycollectai.com" : window.location.origin; magic link via signInWithOtp with emailRedirectTo the same base (shouldCreateUser false).
- Global onAuthStateChange in App: on PASSWORD_RECOVERY navigate("/reset-password"); ResetPassword reads error_code=otp_expired from hash and offers resend.
- admin-data edge function: new actions send_reset_email, send_magic_link, set_temp_password (auth.admin.updateUserById, random 12-char password returned once), get_user_detail returns identity providers. Uses existing is_admin() check unchanged.
- AGENTS.md rule: auth redirects use one helper (authRedirectBase) so native builds never use their internal origin.
