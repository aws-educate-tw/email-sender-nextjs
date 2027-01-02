export const unconfirmedSubmission = {
  status: "unconfirmed",
  message: "Your request may already be queued. Check Email History before sending again.",
} as const;

export async function readEmailSubmission(response: Response) {
  // A timeout or server failure can occur after the request has reached the queue.
  const rejected = [400, 403, 422].includes(response.status);
  if (!response.ok && !rejected) return unconfirmedSubmission;

  const result = await response.json().catch(() => null);
  if (rejected) {
    return {
      status: "error",
      message: typeof result?.message === "string" ? result.message : "The request was rejected.",
    };
  }
  if (result?.status !== "SUCCESS") return unconfirmedSubmission;

  return {
    status: "SUCCESS",
    message: result.message,
    request_id: result.request_id,
    timestamp: result.timestamp,
    sqs_message_id: result.sqs_message_id,
  };
}

export function openTrackingRestriction({
  cc,
  bcc,
  isRsvp,
}: {
  cc?: string[];
  bcc?: string[];
  isRsvp?: boolean;
}) {
  if (cc?.length || bcc?.length) {
    return "Tracking is unavailable with CC or BCC because copies share the same image.";
  }
  if (process.env.NEXT_PUBLIC_EMAIL_OPEN_TRACKING_PREVIEW === "true" && isRsvp) {
    return "Preview supports open tracking for regular email only. RSVP tracking is unavailable.";
  }
  return null;
}
