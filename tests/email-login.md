# Dev email sign-in checks (SCRUM-800)

## Pull request preview

On a Vercel Preview or Netlify Deploy Preview, visit `/login?emailLogin=1`. Use synthetic inputs only.

1. Type `demo@example.com` and press Enter. Expect an empty, editable code field and the same address in the instructions. The resend countdown should decrease.
2. Enter `01234567` and submit. Expect a preview completion message. **Change email** should keep the address editable and clear the code. Opening `/login?emailLogin=1&step=code` directly must also allow typing.
3. Switch to **Magic Link**. Expect a masked address and a preview completion message on confirmation. **Use password instead** should return to the original form at `/login`.
4. Check that the preview never sends an email or verification request, creates a session, or adds the entered values to the URL. Reloading should discard the typed data.

## Dev integration

Use an approved dev test mailbox and synthetic accounts. Record only the scenario, browser, status, elapsed time and outcome. Do not save request bodies, cookies, email content or links.

Run `npm ci` and `npm run check`. Use dev backend endpoints for both `BACKEND_API_ENDPOINT` and `NEXT_PUBLIC_API_ENDPOINT`, and set `NEXT_PUBLIC_RSVP_PAGE_URL` to the dev RSVP page. For the opt-in flow set the following server variables.

- `EMAIL_LOGIN_ORIGIN` must match the browser origin and the email sender's configured login origin. Use `https://tpet-dev.aws-educate.tw` or `http://localhost:3000` for local development.
- `EMAIL_LOGIN_API_URL` is the dev email gateway base URL, without a route suffix. A local test double can run on a separate HTTP localhost port.

Restart the server after changing environment variables.

1. Start with both email variables unset. Check that `/login` and `/login?emailLogin=1` show the original password form. Verify normal password login, wrong password and required password change against the existing baseline.
2. Enable both variables. Repeat password login on `/login`, including with email delivery disabled. It must remain usable without touching the email API. A previously signed-in test session must still reach a protected page.
3. Open `/login?emailLogin=1`. Request an email, confirm that resend is disabled for 60 seconds and enter the 8-digit code. Expect `/emailService`, the same test identity as before, and HTTP-only session cookies. Repeat with an unknown address and check that the initial response copy is identical.
4. Open a fresh link in another browser. Its fragment must clear before preview. Confirm that preview shows a masked address and does not sign in. Only pressing **Confirm and sign in** may sign in that browser. The requesting browser must remain signed out. Reusing either proof must fail.
5. Verify that expired and superseded messages fail. Submit five wrong codes and verify that password login still succeeds. Confirm that **Use password instead** always goes directly to the original login page.
6. Disable email access. The opt-in URL must show the password form, old links must fail closed, and password login must still work.
