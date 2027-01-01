# Dev email sign-in checks (SCRUM-800)

## Pull request preview

On a Vercel Preview or Netlify Deploy Preview, `/login` must show the original password form without the email link. Visit `/login?emailLogin=1` for the simulation. Use synthetic inputs only. The preview controls `step=email`, `step=code` and `step=link` select local examples. They have no effect on the live dev flow. The dev API's `/preview` route only looks up a live link's masked destination.

1. Type `demo@example.com` and press Enter. Expect an empty, editable code field and the same address in the instructions. The resend countdown should decrease.
2. Enter `01234567` and submit. Expect a preview completion message. **Change email** should keep the address editable and clear the code. Opening `/login?emailLogin=1&step=code` directly must also allow typing.
3. Switch to **Magic Link**. Expect a masked address and a preview completion message on confirmation. **Use password instead** should return to the original form at `/login`.
4. Check that the preview never sends an email or verification request, creates a session, or adds the entered values to the URL. Reloading should discard the typed data.
5. Open `/login/confirm#token=example` on the preview. It must go to the simulated confirmation screen and discard the sample fragment. Real email actions stay off even when the preview inherits dev environment variables.

## Dev integration

Use a dev test account and a mailbox you control. Record only the scenario, browser, status, elapsed time and outcome. Do not save request bodies, cookies, email content or links.

Run `npm ci` and `npm run check`. Select the dev site serving `https://tpet-dev.aws-educate.tw` and confirm its mapping to `dev-new`. Scope the settings below to dev only. A production-mode build otherwise loads `.env.production`, so set the public values before building.

- Set both `BACKEND_API_ENDPOINT` and `NEXT_PUBLIC_API_ENDPOINT` to `https://api.tpet.aws-educate.tw/dev`. Set `NEXT_PUBLIC_RSVP_PAGE_URL` to `https://tpet-dev.aws-educate.tw/rsvpPage`.
- `EMAIL_LOGIN_ORIGIN` must match the browser origin and the email sender's configured login origin. Use `https://tpet-dev.aws-educate.tw` or `http://localhost:3000` for local development.
- `EMAIL_LOGIN_API_URL` is the backend Terraform output `dev_email_login_api` for the us-east-1 HTTP API. Include the `/dev` stage without a route suffix. A local test double can run on a separate HTTP localhost port when the site also runs on localhost.

The password page reads local configuration and never calls the email API to decide whether to show the link. Rebuild after changing public values and restart after changing server settings.

1. Start with both email variables unset. Check that `/login` and `/login?emailLogin=1` show the original password form. Verify normal password login, wrong password and required password change against the existing baseline.
2. Enable both email variables. Expect **Sign in by email** under the original form at `/login`. The link must disappear during a required password change or password reset. Repeat password login, including with email delivery disabled. It must remain usable without touching the email API. A previously signed-in test session must still reach a protected page.
3. Select **Sign in by email**. Expect `/login?emailLogin=1`. Request an email, confirm that resend is disabled for 60 seconds and enter the 8-digit code. Expect `/emailService`, the same test identity as before, and HTTP-only session cookies. Repeat with an unknown address and check that the initial response copy is identical.
4. Open a fresh link in another browser. Its fragment must clear before preview. Confirm that preview shows a masked address and does not sign in. Only pressing **Confirm and sign in** may sign in that browser. The requesting browser must remain signed out. Reusing either proof must fail.
5. Verify that expired and superseded messages fail. Submit five wrong codes and verify that password login still succeeds. Confirm that **Use password instead** always goes directly to the original login page.
6. Remove the email settings. The default and opt-in URLs must show the password form without the email link, old links must fail closed, and password login must still work.
7. In an isolated configuration check, a mismatched host or a production API value in either backend variable must suppress real email access. Do not submit credentials to a mismatched environment.
8. Request a code, reload the form, and request the same address during the 60-second cooldown. Check that no duplicate message arrives and the original code still works. After a successful resend, only the latest message should work.
9. With a local test double, simulate a timeout, HTTP 429 and HTTP 503 while previewing or redeeming a proof. Expect a service-unavailable message and a password fallback. An invalid or expired proof should show a distinct verification error.

## Return to the original page

1. While signed out, open a valid dev detail page such as `/emailHistory/<runId>?filter=example`. Check that the login URL carries only the pathname in `returnTo`. Sign in with a password and verify that the detail page opens without the filter.
2. Repeat with **Sign in by email** and a code. Check that switching to email preserves the same destination. Repeat with a fresh link opened in a second browser. Only the confirming browser should sign in and open the original page.
3. Check each protected page at `/emailService`, `/webhookService`, `/emailHistory`, `/campaignService` and `/webhookRecords`. Only the last three support one detail ID consisting of letters, numbers, underscores or hyphens.
4. Direct login and unrecognized destinations must land at `/emailService`. Check duplicate parameters, full URLs, query strings or fragments inside `returnTo`, backslashes, dot segments, extra path segments and paths over 256 characters.
5. With a page already open at `/emailHistory/<runId>`, expire the test session and trigger a protected request. Also test session expiry on webhook submission. Expect one expiry notice, even for concurrent 401 responses. Dismissing the notice must remove only `reason` from the login URL.
6. Repeat each expiry case using password, OTP and a fresh Magic Link in a second browser. Expect the original detail page or the start screen of `/webhookService`. Do not restore query data, replay a submission or resume an unsaved form.
