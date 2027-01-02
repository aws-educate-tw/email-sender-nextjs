// The shared API distribution only routes dev and prod. Keep login, file
// uploads and email history in the same Preview environment as the sender.
export function previewRoute(path: string) {
  const [resource] = path.split(/[/?]/, 1);
  let service = "email";
  if (resource === "auth") service = "auth";
  if (["files", "upload-multiple-file"].includes(resource)) service = "file";
  if (["webhook", "webhooks", "trigger-webhook"].includes(resource)) service = "webhook";
  if (resource === "rsvp") service = "rsvp";

  const origin = `https://preview-${service}-service-internal-api-tpet.aws-educate.tw`;
  if (service === "rsvp") {
    return { path: path.replace(/^rsvp\/?/, ""), base: new URL("/rsvp-service/preview/", origin) };
  }
  return { path, base: new URL("/preview/", origin) };
}
