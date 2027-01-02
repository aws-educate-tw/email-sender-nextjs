# Dev passkey check

The existing TPET login page offers this check alongside the password form.
It verifies a dev Cognito identity and the authentication method. It does
not set or clear the website session or grant API access. Enrolling a
passkey is separate from signing in with it.

## Check before enabling

Run `npm run check` and, on Node 22, `node --experimental-strip-types --test tests/*.test.mjs`.
These tests use local fixtures. The live site must keep the password form
and must never start the dev flow.

On a Netlify deploy preview, branch deploy or Vercel preview, open `/login`
on mobile and desktop. Use sample values only. Select **Continue with TPET**
and try both success and cancellation. You must stay signed out. Then try
the visible password form and **Preview first-time password change**.
The email option opens the SCRUM-800 preview in a separate tab without
passing any form values. Replace this preview link with the local email
entry when the SCRUM-800 branch is integrated.
Expect a local preview message. No credentials, email requests or tokens
should travel over the network or appear in the URL. The passkey endpoint
should return 404. Check that the server actions reject preview submissions
and the API client uses dev even with production environment defaults.

The preview shows the intended order once TPET can establish a session
through shared sign-in. For now, the published dev site keeps password
sign-in first. **Test shared sign-in** checks the authentication method
only. Keep the SCRUM-800 email client and magic link handling separate
from Cognito managed login.

After review and deployment to the existing dev site, verify the published
commit on `dev-new`. The Netlify production context here belongs to the
**dev site** with primary URL `https://tpet-dev.aws-educate.tw`. Confirm the
build uses the dev API at `https://api.tpet.aws-educate.tw/dev` for
`NEXT_PUBLIC_API_ENDPOINT` and the same value for `BACKEND_API_ENDPOINT`
if set. Use Node 22 for the server runtime.

Register the following URLs on the existing dev web check client only:

- `https://tpet-dev.aws-educate.tw/login/passkey/callback`
- `https://tpet-dev.aws-educate.tw/login/passkey/registered`

Set `TPET_DEV_PASSKEY` in the published dev site's private Functions scope
only. It is a JSON object with the dev user pool ID (`pool`), exact managed
login RP hostname (`host`), client ID (`id`), client secret (`secret`) and
the complete array of automation usernames (`services`) from the same
deployment as the Cognito guard. Update the configuration when the registry
changes. Do not put the value in the repository, build environment, PR
previews, logs or browser. No AWS credentials are required on Netlify.

After publishing, verify the existing password flow first. Use an eligible
dev identity to set up a passkey, then sign in again and check for
**Passkey verified by Cognito**. Password or TOTP authentication alone
must never produce that message. Test cancellation and password fallback.
Verify session cookies and protected access are unchanged. Do not record
callback URLs with query strings, personal identifiers or credentials.

To disable, remove the private variable, publish the dev site again, check
that the original login form still works and remove only the two website
callbacks. Keep existing clients, enrolled keys and all other sign-in paths.
