# Shared TPET sign-in on dev

Run `npm run check`, `npm run build` and, with Node 22,
`node --experimental-strip-types --test tests/*.test.mjs`. The offline
tests verify the existing code flow and signed responses without AWS credentials.

### Mobile preview for SCRUM-808

Use [PR #139](https://deploy-preview-139--tpet-dev-aws-educate.netlify.app/login)
in a full browser. Only this Netlify deploy preview alias on the reviewed
branch uses the public dev client. It uses authorization code with PKCE,
an HTTP-only five-minute request cookie, and real dev sessions. Do not give
it a client secret or the published site's private configuration.

1. On a verified dev account, select **Set up a passkey**, sign in with a
   password at Cognito and finish setup on the device. Returning from setup
   alone should leave TPET signed out.
2. Choose **Continue with TPET** and use the passkey. Confirm the same
   profile, a protected page and sign-out. Cancel once and check that no
   session is created. Retest the original username and password form.
3. To receive a code and magic link, use **Use an email code or magic link**
   on TPET. The separate native Cognito code requires regional mail setup.
4. Recheck the deployed commit after changes. Remove the preview build
   exception and retire the public client before closing the trial.

On all other Netlify deploy previews, branch deploys and Vercel previews, **Continue to
TPET dev** opens the published dev site. It never creates a preview session.
Check that no credential form or simulated success is available, that
`/login/passkey` returns 404 and that password actions reject submissions.
Allow only the validated return path and the email selector on the outgoing link.
On the production TPET site only the existing password form should appear.

## Phase 1 · verify without creating a session

After approval and publication on `dev-new`, confirm that the Netlify production
context belongs to **https://tpet-dev.aws-educate.tw**, that the server runtime
is Node 22, and that `NEXT_PUBLIC_API_ENDPOINT` and `BACKEND_API_ENDPOINT`
both use `https://api.tpet.aws-educate.tw/dev`. Complete the backend log and
client checks before using real accounts. Follow [the email checklist](email-login.md)
for SCRUM-800 and restore its origin to the fixed website.

Register these callbacks on the existing dev website client only.

- `https://tpet-dev.aws-educate.tw/login/passkey/callback`
- `https://tpet-dev.aws-educate.tw/login/passkey/registered`

Scope `TPET_DEV_PASSKEY` to the published dev site's private Functions runtime.
Use a JSON object with the dev pool ID (`pool`), exact managed login hostname
(`host`), app client ID (`id`), client secret (`secret`) and complete array
of automation usernames (`services`) matching the Cognito guard. Omit
`enableSession` or set it to false. Never expose the configuration to build
logs, source control, browsers, preview deployments or production.

Check password sign-in, first login, reset and cancellation. Use **Set up a
passkey** on an eligible dev account. Repeat **Test shared sign-in** in a
fresh browser on a phone and a computer. Require an explicit passkey result
for the passkey test. Password and MFA alone must never report that result.
Ensure the check does not change the website session or grant access to data.

## Phase 2 · sign in

Only after Phase 1 passes and the rollout is approved, deploy the dev client
and authorizer in the backend runbook. Check the fixed logout URL
`https://tpet-dev.aws-educate.tw/login`. Set `enableSession` to true in the
same private configuration. Do not use the Outline client on the website.

1. Open a protected page and select **Continue with TPET**. Verify a passkey,
   a native email code and a password in separate runs. Confirm a matching TPET
   profile and the original destination. Check a protected read with the same
   account, including permissions. The browser receives only HTTP-only session
   cookies, limited to the access token lifetime.
2. Check that aborting, failing verification or lacking a matching profile
   leaves existing sessions unchanged. Registration alone must never sign in.
3. Shared sign-out clears local cookies and returns through Cognito to the
   dev login. It does not terminate another tool's established session. Verify
   that direct password and email sign-outs remain local.
4. Repeat the original password, first-login and reset checks and the
   [email code and magic link tests](email-login.md). Record outcomes only.
   Keep identities, tokens, links, callback query strings and codes out of evidence.

To roll back, turn off session creation first, then disable the website client
in the authorizer before restoring any lab callbacks. Remove the private
configuration to hide the shared entry. Keep the password and email clients.
