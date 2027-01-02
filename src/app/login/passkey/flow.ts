import { hkdfSync } from "node:crypto";
import { createRemoteJWKSet, EncryptJWT, jwtDecrypt, jwtVerify } from "jose";
import * as oidc from "openid-client";
import { z } from "zod";

export const site = "https://tpet-dev.aws-educate.tw";
const api = "https://api.tpet.aws-educate.tw/dev";
const callback = site + "/login/passkey/callback";
const registered = site + "/login/passkey/registered";
const schema = z.object({
  pool: z.string().regex(/^us-east-1_[a-zA-Z0-9]+$/),
  host: z.string().regex(/^tpet-outline-dev-[0-9]{12}\.auth\.us-east-1\.amazoncognito\.com$/),
  id: z.string().min(1),
  secret: z.string().min(1),
  services: z.array(z.string().trim().min(1).toLowerCase()).min(1),
  enableSession: z.boolean().optional(),
});

export function settings(host: string | null) {
  // This private variable is scoped to Functions on the published dev site.
  const raw = process.env.TPET_DEV_PASSKEY;
  if (!raw || host !== new URL(site).host || process.env.TPET_DEV_SITE !== "true") return null;
  const endpoint = (
    process.env.BACKEND_API_ENDPOINT || process.env.NEXT_PUBLIC_API_ENDPOINT
  )?.replace(/\/+$/, "");
  if (
    endpoint !== api ||
    (process.env.NEXT_PUBLIC_API_ENDPOINT &&
      process.env.NEXT_PUBLIC_API_ENDPOINT.replace(/\/+$/, "") !== api)
  )
    return null;
  try {
    return schema.parse(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function logoutUrl(config: z.infer<typeof schema>) {
  const url = new URL("/logout", "https://" + config.host);
  url.searchParams.set("client_id", config.id);
  url.searchParams.set("logout_uri", site + "/login");
  return url.href;
}

export function passkeyFlow(config: z.infer<typeof schema>) {
  const { pool, host, id, secret, services } = config;
  const issuer = "https://cognito-idp.us-east-1.amazonaws.com/" + pool;
  const domain = "https://" + host;
  const client = new oidc.Configuration(
    {
      issuer,
      authorization_endpoint: domain + "/oauth2/authorize",
      token_endpoint: domain + "/oauth2/token",
      jwks_uri: issuer + "/.well-known/jwks.json",
      id_token_signing_alg_values_supported: ["RS256"],
    },
    id,
    { client_secret: secret, id_token_signed_response_alg: "RS256" },
    oidc.ClientSecretBasic(secret)
  );
  oidc.enableNonRepudiationChecks(client);
  // Stateless requests must work across different Next.js function invocations.
  const key = new Uint8Array(hkdfSync("sha256", secret, site, "tpet-passkey-dev-v1", 32));
  async function seal(payload: Record<string, unknown>, ttl: string) {
    return new EncryptJWT(payload)
      .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
      .setAudience(site)
      .setIssuedAt()
      .setExpirationTime(ttl)
      .encrypt(key);
  }
  async function read(value: string) {
    const { payload } = await jwtDecrypt(value, key, {
      audience: site,
      keyManagementAlgorithms: ["dir"],
      contentEncryptionAlgorithms: ["A256GCM"],
    });
    return payload;
  }
  async function begin(enroll: boolean, returnTo?: string) {
    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    const verifier = oidc.randomPKCECodeVerifier();
    const url = oidc.buildAuthorizationUrl(client, {
      redirect_uri: callback,
      response_type: "code",
      scope: "openid email",
      prompt: "login",
      state,
      nonce,
      code_challenge_method: "S256",
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
    });
    const signIn = config.enableSession === true && !enroll;
    return { url, value: await seal({ state, nonce, verifier, enroll, signIn, returnTo }, "5m") };
  }
  async function finish(query: string, value: string) {
    const { state, nonce, verifier, enroll, iat, signIn, returnTo } = await read(value);
    const url = new URL(callback + query);
    if (
      typeof state !== "string" ||
      typeof nonce !== "string" ||
      typeof verifier !== "string" ||
      !iat
    )
      throw new Error("Invalid login request");
    // A callback from another tab must not clear the active attempt.
    if (url.searchParams.get("state") !== state) return null;
    const tokens = await oidc.authorizationCodeGrant(client, url, {
      expectedState: state,
      expectedNonce: nonce,
      pkceCodeVerifier: verifier,
    });
    const claims = tokens.claims();
    const username = claims?.["cognito:username"];
    if (
      !claims?.sub ||
      claims.token_use !== "id" ||
      !claims.email ||
      claims.email_verified !== true ||
      typeof username !== "string" ||
      !username ||
      services.includes(username.toLowerCase()) ||
      typeof claims.auth_time !== "number" ||
      !Number.isSafeInteger(claims.auth_time) ||
      claims.auth_time < iat - 5 ||
      claims.auth_time > Date.now() / 1000 + 5
    )
      throw new Error("Ineligible login");
    if (enroll) {
      const setup = new URL("/passkeys/add", domain);
      setup.searchParams.set("client_id", id);
      setup.searchParams.set("redirect_uri", registered);
      return { setup };
    }
    if (signIn === true && config.enableSession === true) {
      // Cognito signs access and ID tokens separately. Only the access token goes to TPET.
      const keys = createRemoteJWKSet(new URL(issuer + "/.well-known/jwks.json"));
      const { payload } = await jwtVerify(tokens.access_token, keys, {
        algorithms: ["RS256"],
        issuer,
        subject: claims.sub,
        requiredClaims: ["exp"],
      });
      if (payload.token_use !== "access" || payload.client_id !== id || !payload.exp) {
        throw new Error("Invalid TPET access token");
      }
      // Never associate a shared login by email or by a previous browser session.
      const profile = await fetch(api + "/auth/users/me", {
        headers: { Authorization: "Bearer " + tokens.access_token },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      if (!profile.ok || (await profile.json())?.user_id !== claims.sub) {
        throw new Error("Missing TPET profile");
      }
      return {
        session: { accessToken: tokens.access_token, expiresAt: payload.exp * 1000, returnTo },
      };
    }
    const passkey = Array.isArray(claims.amr) && claims.amr.some(m => m === "swk" || m === "hwk");
    return { result: passkey ? "passkey" : "other" };
  }
  return { begin, finish, read, seal };
}
