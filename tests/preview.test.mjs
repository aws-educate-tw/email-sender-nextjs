import assert from "node:assert/strict";
import { test } from "node:test";
import {
  allowLoginAction,
  loginRetryMessage,
  loginSourceHeaders,
  previewLoginOrigin,
  requestLoginSource,
} from "../src/lib/login-preview.ts";

const devBuild = {
  CONTEXT: "production",
  BRANCH: "dev-new",
  URL: "https://tpet-dev.aws-educate.tw/",
  VERCEL: "",
  VERCEL_ENV: "",
  REVIEW_ID: "",
  HEAD: "",
  DEPLOY_PRIME_URL: "",
};

const host = "deploy-preview-139--tpet-dev-aws-educate.netlify.app";
const origin = `https://${host}`;
const source = `1740000000.${"a".repeat(32)}.${"f".repeat(64)}`;
const loginBuild = {
  CONTEXT: "deploy-preview",
  REVIEW_ID: "139",
  DEPLOY_PRIME_URL: origin,
  HEAD: "feature/SCRUM-808-dev-site-passkey",
};

for (const [name, overrides, preview, devSite, livePreview = false] of [
  ["published dev site", {}, false, true],
  ["Netlify deploy preview", { CONTEXT: "deploy-preview" }, true, false],
  ["Netlify branch deploy", { CONTEXT: "branch-deploy" }, true, false],
  ["Vercel preview overrides published dev settings", { VERCEL_ENV: "preview" }, true, false],
  ["live TPET domain", { URL: "https://tpet.aws-educate.tw" }, false, false],
  ["other branch on the dev domain", { BRANCH: "main" }, false, false],
  ["approved login preview", loginBuild, true, false, true],
  ["other PR", { ...loginBuild, REVIEW_ID: "140" }, true, false],
  ["other source branch", { ...loginBuild, HEAD: "other" }, true, false],
  ["other deploy URL", { ...loginBuild, DEPLOY_PRIME_URL: origin + ".example" }, true, false],
  ["branch with preview variables", { ...loginBuild, CONTEXT: "branch-deploy" }, true, false],
  ["Vercel with preview variables", { ...loginBuild, VERCEL: "1" }, true, false],
]) {
  test(name, async t => {
    const original = process.env;
    process.env = { ...original, ...devBuild, ...overrides };
    t.after(() => {
      process.env = original;
    });

    // Re-evaluate the build-time flags for each deployment.
    const { default: config } = await import(`../next.config.mjs?${encodeURIComponent(name)}`);
    assert.equal(config.env.TPET_DEPLOY_PREVIEW, String(preview));
    assert.equal(config.env.TPET_DEV_SITE, String(devSite));
    assert.equal(config.env.TPET_LOGIN_PREVIEW_ORIGIN, livePreview ? origin : "");
    if (livePreview) {
      assert.equal(config.env.BACKEND_API_ENDPOINT, "https://api.tpet.aws-educate.tw/dev");
      assert.equal(config.env.NEXT_PUBLIC_API_ENDPOINT, config.env.BACKEND_API_ENDPOINT);
    }

    assert.equal(
      config.env.NEXT_PUBLIC_RSVP_PAGE_URL,
      livePreview ? "https://tpet-dev.aws-educate.tw/rsvpPage" : undefined
    );
    Object.assign(process.env, config.env);
    assert.equal(previewLoginOrigin(host), livePreview ? origin : null);
    assert.equal(allowLoginAction(new Headers({ host, origin })), !preview || livePreview);
    const request = new Headers({ host, origin, "X-TPET-Source": "not-a-receipt" });
    assert.deepEqual(
      loginSourceHeaders(request, source),
      livePreview ? { "X-TPET-Source": source } : {}
    );
    assert.deepEqual(loginSourceHeaders(request), {});
    assert.equal(!!loginRetryMessage(new Response(null, { status: 429 })), livePreview);
    if (preview) {
      assert.equal(allowLoginAction(new Headers({ host })), false);
      assert.equal(allowLoginAction(new Headers({ origin })), false);
      assert.equal(allowLoginAction(new Headers({ host, origin: origin + ".example" })), false);
      assert.equal(allowLoginAction(new Headers({ host: host + ".example", origin })), false);
    }
  });
}

function setupPreview(t) {
  const original = process.env;
  process.env = { ...original, TPET_LOGIN_PREVIEW_ORIGIN: origin, TPET_DEPLOY_PREVIEW: "true" };
  globalThis.window = { location: new URL(origin + "/login/confirm#private") };
  t.after(() => {
    process.env = original;
    delete globalThis.window;
  });
}

test("only the approved origin requests anonymous receipts and forwards well-formed values", async t => {
  setupPreview(t);
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ source }));
  assert.equal(await requestLoginSource(), source);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, "https://w541w7ky51.execute-api.us-east-1.amazonaws.com/dev/source");
  assert.equal(options.credentials, "omit");
  assert.equal(options.referrerPolicy, "no-referrer");
  assert.equal(options.cache, "no-store");
  assert.equal(options.redirect, "error");
  assert.ok(options.signal instanceof AbortSignal);
  assert.equal(options.body, undefined);
  assert.equal(options.headers, undefined);

  window.location = new URL(origin + ".example");
  assert.equal(await requestLoginSource(), undefined);
  window.location = new URL(origin);
  process.env.TPET_DEPLOY_PREVIEW = "false";
  assert.equal(await requestLoginSource(), undefined);
  assert.equal(fetch.mock.callCount(), 1);
});

test("missing, malformed, or cross-origin receipts are omitted", t => {
  setupPreview(t);
  for (const value of [undefined, [], source + "\r\n", source.slice(1), source.toUpperCase()]) {
    assert.deepEqual(loginSourceHeaders(new Headers({ host, origin }), value), {});
  }
  assert.deepEqual(
    loginSourceHeaders(new Headers({ host, origin: origin + ".example" }), source),
    {}
  );
  assert.deepEqual(
    loginSourceHeaders(new Headers({ host: host + ".example", origin }), source),
    {}
  );
});

test("source failures leave the normal login request available", async t => {
  setupPreview(t);
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ source: "bad" }));
  assert.equal(await requestLoginSource(), undefined);
  fetch.mock.mockImplementation(async () => Response.json({ source }, { status: 503 }));
  assert.equal(await requestLoginSource(), undefined);
  fetch.mock.mockImplementation(async () => {
    throw new Error("timeout");
  });
  assert.equal(await requestLoginSource(), undefined);
});

test("429 retry hints use a bounded delay", t => {
  setupPreview(t);
  const hint = value =>
    loginRetryMessage(new Response(null, { status: 429, headers: { "Retry-After": value } }));
  assert.match(hint("1"), /in 1 second\./);
  assert.match(hint("32"), /in 32 seconds\./);
  assert.match(hint("not-a-delay"), /in 60 seconds\./);
  assert.equal(loginRetryMessage(new Response(null, { status: 400 })), undefined);
});
