import { strict as assert } from "node:assert";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import EmailOpenTracking, { OpenAttempt, OpenRate } from "../src/app/ui/email-open-tracking";

const first = "2027-01-03T01:00:00Z";
const last = "2027-01-03T01:10:00Z";
function render(...attempts: OpenAttempt[]) {
  return renderToStaticMarkup(createElement(EmailOpenTracking, { attempts }));
}

test("delivered emails count once, and missing delivery is different from zero opens", () => {
  function summary(opened_count: number, delivered_count: number, unique_open_rate: number | null) {
    return renderToStaticMarkup(
      createElement(OpenRate, {
        summary: { opened_count, delivered_count, unique_open_rate },
      })
    );
  }
  assert.match(summary(48, 96, 0.5), /50%.*48 of 96/);
  assert.match(summary(0, 96, 0), />0%</);
  assert.match(summary(0, 0, null), /No data/);
});

test("attempts have separate counts and first and latest image load times", () => {
  const open = { status: "DETECTED", attempted_at: null, first_opened_at: first } as const;
  const html = render(
    { ...open, open_count: 3, last_opened_at: last },
    { ...open, open_count: 1, last_opened_at: first }
  );
  assert.match(
    html,
    /Attempt 1.*3 estimated opens.*First.*Latest.*Attempt 2.*1 estimated open.*First &amp; latest/
  );
  assert.equal(html.split("<time ").length - 1, 3);
  assert.ok(html.includes(last));
  assert.doesNotMatch(render(open), /undefined|NaN|0 estimated opens/);
});

test("every state explains itself without hover, color or backend codes", () => {
  const descriptions = {
    DETECTED: "automatically",
    NO_SIGNAL: "may have read",
    NOT_TRACKED: "no tracking record",
    ENDED: "60 days",
    FAILED: "could not be sent",
    PENDING: "before resending",
    EXPIRED: "retention period",
  };
  for (const status of Object.keys(descriptions) as OpenAttempt["status"][]) {
    const html = render({ status, attempted_at: null, first_opened_at: null });
    assert.ok(html.includes(descriptions[status]));
    assert.ok(!html.includes(status));
    assert.doesNotMatch(html, /unread|title=/i);
  }
  assert.match(render(), /no tracking record/);
});
