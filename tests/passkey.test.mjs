// Run with Node 22: node --experimental-strip-types --test tests/passkey.test.mjs
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync } from "node:crypto";
import { test } from "node:test";
import { exportJWK, SignJWT } from "jose";
import { passkeyFlow, settings } from "../src/app/login/passkey/flow.ts";

const site = "https://tpet-dev.aws-educate.tw";
const config = {
  pool: "us-east-1_fixture",
  host: "tpet-outline-dev-000000000000.auth.us-east-1.amazoncognito.com",
  id: "fixture-client",
  secret: "fixture-only",
  services: ["test-automation", "test-runner"],
};

test("only the configured dev build, domain and API enable the check", () => {
  const host = new URL(site).host;
  process.env.TPET_DEV_SITE = "true";
  process.env.TPET_DEV_PASSKEY = JSON.stringify(config);
  process.env.BACKEND_API_ENDPOINT = "https://api.tpet.aws-educate.tw/dev";
  process.env.NEXT_PUBLIC_API_ENDPOINT = process.env.BACKEND_API_ENDPOINT;
  assert.deepEqual(settings(host), config);
  assert.equal(settings("preview.example.invalid"), null);
  process.env.TPET_DEV_SITE = "false";
  assert.equal(settings(host), null);
  process.env.TPET_DEV_SITE = "true";
  process.env.NEXT_PUBLIC_API_ENDPOINT = "https://api.tpet.aws-educate.tw/prod";
  assert.equal(settings(host), null);
  process.env.NEXT_PUBLIC_API_ENDPOINT = process.env.BACKEND_API_ENDPOINT;
  process.env.TPET_DEV_PASSKEY = JSON.stringify({ ...config, services: [] });
  assert.equal(settings(host), null);
  delete process.env.TPET_DEV_PASSKEY;
  assert.equal(settings(host), null);
});

const issuer = "https://cognito-idp.us-east-1.amazonaws.com/" + config.pool;
const domain = "https://" + config.host;
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = await exportJWK(publicKey);

async function complete(t, method, enroll = false, overrides = {}) {
  const { url, value } = await passkeyFlow(config).begin(enroll);
  const params = url.searchParams;
  assert.equal(url.origin + url.pathname, domain + "/oauth2/authorize");
  assert.equal(params.get("redirect_uri"), site + "/login/passkey/callback");
  assert.equal(params.get("prompt"), "login");
  assert.equal(params.get("response_type"), "code");
  assert.equal(params.get("code_challenge_method"), "S256");
  assert.ok(params.get("state") && params.get("nonce"));

  t.mock.method(globalThis, "fetch", async (endpoint, init) => {
    if (endpoint === issuer + "/.well-known/jwks.json")
      return Response.json({ keys: [{ ...jwk, kid: "fixture" }] });
    assert.equal(endpoint, domain + "/oauth2/token");
    const verifier = new URLSearchParams(init.body).get("code_verifier");
    assert.equal(
      createHash("sha256").update(verifier).digest("base64url"),
      params.get("code_challenge")
    );
    const id_token = await new SignJWT({
      nonce: params.get("nonce"),
      token_use: "id",
      "cognito:username": "test-user",
      email: "test@example.invalid",
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000),
      amr: [method],
      ...overrides,
    })
      .setProtectedHeader({ alg: "RS256", kid: "fixture" })
      .setIssuer(issuer)
      .setAudience(config.id)
      .setSubject("fixture-subject")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);
    return Response.json({ token_type: "Bearer", access_token: "fixture", id_token });
  });
  // Simulate the callback arriving on a separate function instance.
  return passkeyFlow(config).finish("?code=fixture&state=" + params.get("state"), value);
}

test("a callback from another tab does not exchange a code or complete the current attempt", async t => {
  const { value } = await passkeyFlow(config).begin(false);
  const exchange = t.mock.method(globalThis, "fetch", () => assert.fail("unexpected exchange"));
  assert.equal(await passkeyFlow(config).finish("?code=fixture&state=other-tab", value), null);
  assert.equal(exchange.mock.callCount(), 0);
});

for (const [reason, claims] of [
  ["service account", { "cognito:username": "Test-Automation" }],
  ["unverified email", { email_verified: false }],
  ["stale sign-in", { auth_time: Math.floor(Date.now() / 1000) - 120 }],
]) {
  test("reject a signed response with " + reason, async t => {
    await assert.rejects(complete(t, "swk", false, claims), /Ineligible login/);
  });
}

test("reject a signed response with a mismatched nonce", async t => {
  await assert.rejects(complete(t, "swk", false, { nonce: "other-request" }), {
    code: "OAUTH_JWT_CLAIM_COMPARISON_FAILED",
  });
});

test("setup returns to the fixed dev registration page", async t => {
  const { setup } = await complete(t, "pwd", true);
  assert.equal(setup.origin + setup.pathname, domain + "/passkeys/add");
  assert.equal(setup.searchParams.get("client_id"), config.id);
  assert.equal(setup.searchParams.get("redirect_uri"), site + "/login/passkey/registered");
});

for (const [method, result] of [
  ["swk", "passkey"],
  ["hwk", "passkey"],
  ["pwd", "other"],
]) {
  test("signed " + method + " sign-in returns only the display result", async t => {
    assert.deepEqual(await complete(t, method), { result });
  });
}
