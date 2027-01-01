const statusLabels = {
  DETECTED: "First open detected",
  NO_SIGNAL: "No open signal yet",
  NOT_TRACKED: "Not tracked",
  ENDED: "Tracking ended without a signal",
  FAILED: "Send failed",
  PENDING: "Awaiting send confirmation",
  EXPIRED: "Tracking record expired",
};

export interface OpenAttempt {
  status: keyof typeof statusLabels;
  first_opened_at: string | null;
  attempted_at: string | null;
}

function LocalTime({ value }: { value: string }) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return <time dateTime={value}>{date.toLocaleString()}</time>;
}

export default function EmailOpenTracking({ attempts }: { attempts?: OpenAttempt[] }) {
  if (!attempts?.length) return <span className="text-gray-600">{statusLabels.NOT_TRACKED}</span>;

  return (
    <ol className="divide-y divide-gray-200">
      {attempts.map(({ status, first_opened_at, attempted_at }, index) => (
        <li key={index} className="py-2 first:pt-0 last:pb-0">
          {attempts.length > 1 && (
            <div className="mb-1 text-xs text-gray-600">
              Attempt {index + 1}
              {attempted_at && (
                <>
                  {" · "}
                  <LocalTime value={attempted_at} />
                </>
              )}
            </div>
          )}
          {status === "DETECTED" ? (
            <>
              <div className="font-medium text-teal-800">{statusLabels.DETECTED}</div>
              {first_opened_at && (
                <div className="mt-0.5 text-xs tabular-nums text-gray-600">
                  <LocalTime value={first_opened_at} />
                </div>
              )}
            </>
          ) : (
            <span className="text-gray-600">{statusLabels[status] ?? "Status unavailable"}</span>
          )}
        </li>
      ))}
    </ol>
  );
}
