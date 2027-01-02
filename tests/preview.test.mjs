import assert from "node:assert/strict";
import { test } from "node:test";
import { allowLoginAction, previewLoginOrigin } from "../src/lib/login-preview.ts";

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

    Object.assign(process.env, config.env);
    assert.equal(previewLoginOrigin(host), livePreview ? origin : null);
    assert.equal(allowLoginAction(new Headers({ host, origin })), !preview || livePreview);
    if (preview) {
      assert.equal(allowLoginAction(new Headers({ host })), false);
      assert.equal(allowLoginAction(new Headers({ origin })), false);
      assert.equal(allowLoginAction(new Headers({ host, origin: origin + ".example" })), false);
      assert.equal(allowLoginAction(new Headers({ host: host + ".example", origin })), false);
    }
  });
}
