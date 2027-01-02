import { previewRoute } from "../src/lib/preview-route";
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { openTrackingRestriction, readEmailSubmission } from "../src/lib/email-submission";

test("only a successful HTTP response with queue confirmation marks a send as accepted", async () => {
  const response = Response.json({ status: "SUCCESS", message: "Queued" }, { status: 202 });
  assert.equal((await readEmailSubmission(response)).status, "SUCCESS");
});

test("a timeout, server error or unreadable acknowledgement never invites a retry", async () => {
  for (const response of [
    new Response(null, { status: 408 }),
    Response.json({ message: "Please try again." }, { status: 500 }),
    Response.json({ status: "SUCCESS" }, { status: 502 }),
    new Response("invalid JSON", { status: 202 }),
    Response.json({}, { status: 202 }),
  ]) {
    const result = await readEmailSubmission(response);
    assert.equal(result.status, "unconfirmed");
    assert.match(result.message, /Check Email History/);
    assert.doesNotMatch(result.message, /try again/i);
  }
});

test("validation rejections remain actionable", async () => {
  const response = Response.json({ message: "Invalid attachment" }, { status: 400 });
  assert.deepEqual(await readEmailSubmission(response), {
    status: "error",
    message: "Invalid attachment",
  });
});

test("tracking excludes copies and blocks RSVP only in Preview", () => {
  const previous = process.env.NEXT_PUBLIC_EMAIL_OPEN_TRACKING_PREVIEW;
  try {
    process.env.NEXT_PUBLIC_EMAIL_OPEN_TRACKING_PREVIEW = "true";
    assert.equal(openTrackingRestriction({}), null);
    assert.match(openTrackingRestriction({ isRsvp: true }) ?? "", /RSVP/);
    process.env.NEXT_PUBLIC_EMAIL_OPEN_TRACKING_PREVIEW = "false";
    assert.equal(openTrackingRestriction({ isRsvp: true }), null);
    assert.match(openTrackingRestriction({ cc: ["cc@example.invalid"] }) ?? "", /CC/);
    assert.match(openTrackingRestriction({ bcc: ["bcc@example.invalid"] }) ?? "", /BCC/);
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_EMAIL_OPEN_TRACKING_PREVIEW;
    else process.env.NEXT_PUBLIC_EMAIL_OPEN_TRACKING_PREVIEW = previous;
  }
});

test("trial requests use the matching Preview service even with a production fallback", () => {
  for (const [path, service, route] of [
    ["auth/login", "auth", "/preview/auth/login"],
    ["files?limit=10", "file", "/preview/files?limit=10"],
    ["upload-multiple-file", "file", "/preview/upload-multiple-file"],
    ["send-email", "email", "/preview/send-email"],
    ["runs/one/emails", "email", "/preview/runs/one/emails"],
    ["webhooks", "webhook", "/preview/webhooks"],
    ["rsvp/campaigns", "rsvp", "/rsvp-service/preview/campaigns"],
  ]) {
    const resolved = previewRoute(path);
    assert.equal(
      new URL(resolved.path, resolved.base).href,
      `https://preview-${service}-service-internal-api-tpet.aws-educate.tw${route}`
    );
  }
});
