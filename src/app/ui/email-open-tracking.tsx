const states = {
  DETECTED: {
    label: "Open detected",
    detail: "Each image load counts as an open. Mail apps can load images automatically.",
    color: "bg-green-100 text-green-800",
  },
  NO_SIGNAL: {
    label: "No open detected yet",
    detail:
      "Tracking is on, but the image hasn’t loaded. The recipient may have read the email with images blocked.",
    color: "bg-blue-100 text-blue-800",
  },
  NOT_TRACKED: {
    label: "Not tracked",
    detail: "There is no tracking record for this email, so we can’t tell if it was opened.",
    color: "bg-gray-100 text-gray-700",
  },
  ENDED: {
    label: "Tracking ended",
    detail: "No image load was detected in 60 days. The email may still have been read.",
    color: "bg-gray-100 text-gray-700",
  },
  FAILED: {
    label: "Send failed",
    detail: "The email could not be sent, so there are no opens to report.",
    color: "bg-red-100 text-red-800",
  },
  PENDING: {
    label: "Waiting for confirmation",
    detail: "The mail service hasn’t confirmed the send yet. Check back before resending.",
    color: "bg-yellow-100 text-yellow-800",
  },
  EXPIRED: {
    label: "Record expired",
    detail: "The retention period ended. Open times and counts are no longer available.",
    color: "bg-gray-100 text-gray-700",
  },
};

export interface OpenAttempt {
  status: keyof typeof states;
  first_opened_at: string | null;
  attempted_at: string | null;
  last_opened_at?: string | null;
  open_count?: number | null;
}

export interface OpenSummary {
  delivered_count: number;
  opened_count: number;
  unique_open_rate: number | null;
}

export function OpenRate({ summary }: { summary: OpenSummary }) {
  const { delivered_count, opened_count, unique_open_rate } = summary;
  const rate =
    unique_open_rate == null
      ? null
      : new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 2 }).format(
          unique_open_rate
        );
  return (
    <div className="border-b border-gray-200 px-4 py-3 text-sm text-gray-700">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="font-medium text-gray-900">Estimated open rate</h2>
        <strong className="text-xl tabular-nums text-sky-950">{rate ?? "No data"}</strong>
        <span>
          {rate === null
            ? "No tracked emails with confirmed delivery are available."
            : `The tracking image loaded in ${opened_count.toLocaleString()} of ${delivered_count.toLocaleString()} delivered ${delivered_count === 1 ? "email" : "emails"}.`}
        </span>
      </div>
      <p className="mt-1 text-xs text-gray-600">
        Covers this entire send. Each delivered email counts once, even if the image loads again.
        Only tracked emails still within the retention period are included.
      </p>
    </div>
  );
}

function LocalTime({ value }: { value: string }) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return <time dateTime={value}>{date.toLocaleString()}</time>;
}

export default function EmailOpenTracking({ attempts }: { attempts?: OpenAttempt[] }) {
  const rows: OpenAttempt[] = attempts?.length
    ? attempts
    : [{ status: "NOT_TRACKED", first_opened_at: null, attempted_at: null }];
  return (
    <ol className="divide-y divide-gray-200 text-xs leading-5 text-gray-600 xl:max-w-xs">
      {rows.map(({ status, first_opened_at, last_opened_at, attempted_at, open_count }, index) => {
        const state = Object.hasOwn(states, status)
          ? states[status]
          : {
              label: "Status unavailable",
              detail: "We couldn’t determine tracking for this email.",
              color: "bg-gray-100 text-gray-700",
            };
        return (
          <li key={index} className="space-y-1 py-2 first:pt-0 last:pb-0">
            {rows.length > 1 && (
              <div>
                Attempt {index + 1}
                {attempted_at && (
                  <>
                    {" "}
                    · <LocalTime value={attempted_at} />
                  </>
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded px-2 py-1 font-medium leading-4 ${state.color}`}>
                {state.label}
              </span>
              {status === "DETECTED" && open_count != null && (
                <span className="font-medium text-gray-800">
                  {open_count.toLocaleString()}{" "}
                  {open_count === 1 ? "estimated open" : "estimated opens"}
                </span>
              )}
            </div>
            {status === "DETECTED" && first_opened_at && (
              <div className="tabular-nums">
                <div>
                  {first_opened_at === last_opened_at ? "First & latest" : "First"} ·{" "}
                  <LocalTime value={first_opened_at} />
                </div>
                {last_opened_at && last_opened_at !== first_opened_at && (
                  <div>
                    Latest · <LocalTime value={last_opened_at} />
                  </div>
                )}
              </div>
            )}
            <p>{state.detail}</p>
          </li>
        );
      })}
    </ol>
  );
}
