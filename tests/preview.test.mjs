import assert from "node:assert/strict";
import { test } from "node:test";

const devBuild = {
  CONTEXT: "production",
  BRANCH: "dev-new",
  URL: "https://tpet-dev.aws-educate.tw/",
  VERCEL_ENV: "",
};

for (const [name, overrides, preview, devSite] of [
  ["published dev site", {}, false, true],
  ["Netlify deploy preview", { CONTEXT: "deploy-preview" }, true, false],
  ["Netlify branch deploy", { CONTEXT: "branch-deploy" }, true, false],
  ["Vercel preview overrides published dev settings", { VERCEL_ENV: "preview" }, true, false],
  ["live TPET domain", { URL: "https://tpet.aws-educate.tw" }, false, false],
  ["other branch on the dev domain", { BRANCH: "main" }, false, false],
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
  });
}
