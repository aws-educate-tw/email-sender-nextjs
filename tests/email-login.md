# Dev email sign-in checks (SCRUM-800)

## Mobile trial on PR #139

Use the [fixed Netlify preview](https://deploy-preview-139--tpet-dev-aws-educate.netlify.app/login)
in Safari or Chrome. This build pins the TPET dev API and its email service.
The backend email origin must be the same HTTPS origin as the preview.
Use a verified dev account. Never put passwords, codes or sign-in links in test reports.

1. Check the original password form and the passkey setup and sign-in controls.
2. Choose **Use an email code or magic link**. Request a message and enter the eight-digit code in the requesting browser. Verify the signed-in account and sign out.
3. Request a new message. Open its link on a phone and check the preview hostname, masked address, confirmation and signed-in account. Only the confirming browser should sign in.
4. Check password sign-in again. Confirm that a deploy permalink, a different preview or a cross-origin action cannot submit sign-in requests.
5. At the end of the trial, restore the dev email origin and remove the preview exception and its registered callbacks together.

## Inactive deployments

On all other Netlify previews, branch deploys, Vercel previews and the production site, email sign-in is disabled even if the runtime inherits dev email settings.

1. Open `/login`, `/login?emailLogin=1` and `/login?emailLogin=1&step=code`. Expect no email form, simulated results or requests to the email API.
2. Open `/login/confirm#token=example`. Check that the fragment disappears, a service-unavailable message appears and no email confirmation, session or outbound verification request is created. There must be no redirect carrying the fragment.

## Dev integration

Use a dev test account and a mailbox you control. Record only the scenario, browser, status, elapsed time and outcome. Do not save request bodies, cookies, email content or links.

Run `npm ci` and `npm run check`. Select the dev site serving `https://tpet-dev.aws-educate.tw` and confirm the production context of this dev site maps to `dev-new` with `TPET_DEV_SITE` set by the build. Scope the settings below to dev only. A production-mode build otherwise loads `.env.production`, so set the public values before building.

- Set both `BACKEND_API_ENDPOINT` and `NEXT_PUBLIC_API_ENDPOINT` to `https://api.tpet.aws-educate.tw/dev`. Set `NEXT_PUBLIC_RSVP_PAGE_URL` to `https://tpet-dev.aws-educate.tw/rsvpPage`.
- `EMAIL_LOGIN_ORIGIN` must match the browser origin and the email sender's configured login origin. Use `https://tpet-dev.aws-educate.tw` or `http://localhost:3000` for local development.
- `EMAIL_LOGIN_API_URL` is the backend Terraform output `dev_email_login_api` for the us-east-1 HTTP API. Include the `/dev` stage without a route suffix. A local test double can run on a separate HTTP localhost port when the site also runs on localhost.

The password page reads local configuration and never calls the email API to decide whether to show the link. Rebuild after changing public values and restart after changing server settings.

1. Start with both email variables unset. Check that `/login` and `/login?emailLogin=1` show the original password form. Verify normal password login, wrong password and required password change against the existing baseline.
2. Enable both email variables. Expect **Sign in by email** under the original form at `/login`. The link must disappear during a required password change or password reset. Repeat password login, including with email delivery disabled. It must remain usable without touching the email API. A previously signed-in test session must still reach a protected page.
3. Select **Sign in by email**. Expect `/login?emailLogin=1`. Request an email, confirm that resend is disabled for 60 seconds and enter the 8-digit code. Expect `/emailService`, the same test identity as before, and HTTP-only session cookies. Repeat with an unknown address and check that the initial response copy is identical.
4. Open a fresh link in another browser. Its fragment must clear before the masked address lookup. Confirm that this lookup does not sign in. Only pressing **Confirm and sign in** may sign in that browser. The requesting browser must remain signed out. Reusing either proof must fail.
5. Verify that expired and superseded messages fail. Submit five wrong codes and verify that password login still succeeds. Confirm that **Use password instead** always goes directly to the original login page.
6. Remove the email settings. The default and opt-in URLs must show the password form without the email link, old links must fail closed, and password login must still work.
7. In an isolated configuration check, a mismatched host or a production API value in either backend variable must suppress real email access. Do not submit credentials to a mismatched environment.
8. Request a code, reload the form, and request the same address during the 60-second cooldown. Check that no duplicate message arrives and the original code still works. After a successful resend, only the latest message should work.
9. With a local test double, simulate a timeout, HTTP 429 and HTTP 503 while looking up the masked destination or redeeming a proof. Expect a service-unavailable message and a password fallback. An invalid or expired proof should show a distinct verification error.
10. After a shared sign-in, complete email sign-in on the same browser. Verify the old shared login marker is cleared. Signing out should end the local TPET session without redirecting to Cognito.

## Return to the original page

1. While signed out, open a valid dev detail page such as `/emailHistory/<runId>?filter=example`. Check that the login URL carries only the pathname in `returnTo`. Sign in with a password and verify that the detail page opens without the filter.
2. Repeat with **Sign in by email** and a code. Check that switching to email preserves the same destination. Repeat with a fresh link opened in a second browser. Only the confirming browser should sign in and open the original page.
3. Check each protected page at `/emailService`, `/webhookService`, `/emailHistory`, `/campaignService` and `/webhookRecords`. Only the last three support one detail ID consisting of letters, numbers, underscores or hyphens.
4. Direct login and unrecognized destinations must land at `/emailService`. Check duplicate parameters, full URLs, query strings or fragments inside `returnTo`, backslashes, dot segments, extra path segments and paths over 256 characters.
5. With a page already open at `/emailHistory/<runId>`, expire the test session and trigger a protected request. Also test session expiry on webhook submission. Expect one expiry notice, even for concurrent 401 responses. Dismissing the notice must remove only `reason` from the login URL.
6. Repeat each expiry case using password, OTP and a fresh Magic Link in a second browser. Expect the original detail page or the start screen of `/webhookService`. Do not restore query data, replay a submission or resume an unsaved form.
