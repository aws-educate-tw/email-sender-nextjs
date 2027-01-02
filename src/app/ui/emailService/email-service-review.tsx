import React, { useState } from "react";
import { Send, X, Check, Paperclip, User, FileText, Table, Download } from "lucide-react";
import Link from "next/link";
import { submitForm } from "@/lib/actions";
import { openTrackingRestriction, unconfirmedSubmission } from "@/lib/email-submission";
import Modal from "@/app/ui/emailService/modal";
import SpreadsheetPreview from "@/app/ui/emailService/spreadsheet-preview";
import TemplatePreview from "@/app/ui/emailService/template-preview";
import { EmailDataType } from "@/app/ui/emailService/type";

interface ReviewProps {
  emailData: EmailDataType;
  onSubmit: () => void;
}

export default function EmailServiceReview({ emailData, onSubmit }: ReviewProps) {
  const [stage, setStage] = useState<"ready" | "submitting" | "success" | "unconfirmed">("ready");
  const isSubmitting = stage === "submitting";
  const isSuccess = stage === "success";
  const [error, setError] = useState<string | null>(null);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showSpreadsheetModal, setShowSpreadsheetModal] = useState(false);
  const [trackOpens, setTrackOpens] = useState(false);
  const trackingAvailable = process.env.NEXT_PUBLIC_EMAIL_OPEN_TRACKING_ENABLED === "true";
  const trackingPreview = process.env.NEXT_PUBLIC_EMAIL_OPEN_TRACKING_PREVIEW === "true";
  const restriction = openTrackingRestriction(emailData);
  const canTrack = trackingAvailable && !restriction;

  const handleSend = async () => {
    if (stage !== "ready") return;
    setError(null);
    setStage("submitting");

    const formData: any = {
      subject: emailData.subject,
      display_name: emailData.senderName,
      template_file_id: emailData.templateFileId,
      spreadsheet_file_id: emailData.spreadsheetFileId,
      recipient_source: "SPREADSHEET",
      is_generate_certificate: emailData.provideCertification === "yes",
    };

    if (emailData.localPart?.trim()) formData.sender_local_part = emailData.localPart.trim();
    if (emailData.replyTo?.trim()) formData.reply_to = emailData.replyTo.trim();
    if (emailData.cc?.length) formData.cc = emailData.cc;
    if (emailData.bcc?.length) formData.bcc = emailData.bcc;
    if (canTrack && trackOpens) formData.track_opens = true;
    if (emailData.attachments?.length)
      formData.attachment_file_ids = emailData.attachments.map(f => f.file_id);
    if (
      emailData.isRsvp &&
      emailData.campaignId &&
      emailData.campaignStartTime &&
      emailData.registrationDeadline
    ) {
      formData.run_type = "RSVP";
      formData.campaign_id = emailData.campaignId;
      formData.campaign_start_time = emailData.campaignStartTime;
      formData.registration_deadline = emailData.registrationDeadline;
    }

    try {
      const res = await submitForm(JSON.stringify(formData));

      if (res.status === "SUCCESS") {
        setStage("success");
        setTimeout(() => onSubmit(), 3000);
      } else if (res.status === "error") {
        setError(res.message || "The request was rejected.");
        setStage("ready");
      } else {
        setStage("unconfirmed");
      }
    } catch {
      setStage("unconfirmed");
    }
  };

  return (
    <>
      <div className="flex flex-col gap-4 border-2 border-gray-100 rounded-lg p-6 pb-10 mb-4 bg-white shadow-lg">
        {/* Header */}
        <div>
          <h1
            className={`text-3xl font-bold ${emailData.subject ? "" : "text-red-500 italic underline"}`}
          >
            {emailData.subject || "Subject is missing!"}
          </h1>
        </div>
        <div className="flex gap-2 items-center">
          <div className="p-1 bg-sky-950 rounded-full">
            <User className="w-8 h-8 text-white" />
          </div>
          <div>
            <div
              className={`font-semibold ${emailData.senderName ? "" : "text-red-500 italic underline"}`}
            >
              {emailData.senderName || "Sender Name is missing"}
            </div>
            <div className="text-gray-500">{`${emailData.localPart || "cloudambassador"}@aws-educate.tw`}</div>
          </div>
        </div>

        <hr className="border-t border-gray-200 my-4" />

        {/* Template and Spreadsheet */}
        <div>
          <p className="text-xl font-bold">Selected Template and Spreadsheet</p>
        </div>
        <div className="flex flex-wrap w-full gap-4 mb-6">
          <div className="bg-blue-50 flex flex-col md:flex-row justify-between items-start md:items-center border-2 border-gray-200 rounded-lg p-4 md:p-6 w-full">
            <div className="flex gap-4 items-center ">
              <FileText className="w-8 h-8 text-blue-600" />
              <div>
                <div className="font-semibold">Template</div>
                <div
                  className={
                    emailData.templateFileName
                      ? "text-gray-500 break-words"
                      : "text-red-500 italic underline"
                  }
                >
                  {emailData.templateFileName || "No template selected."}
                </div>
              </div>
            </div>
            <button
              onClick={() => setShowTemplateModal(true)}
              className="mt-3 md:mt-0 bg-white shadow-md hover:shadow-lg text-blue-500 hover:text-blue-600 font-semibold border border-gray-200 px-4 py-1 rounded-full"
            >
              view
            </button>
          </div>

          <div className="bg-green-50 flex flex-col md:flex-row justify-between items-start md:items-center border-2 border-gray-200 rounded-lg p-4 md:p-6 w-full">
            <div className="flex gap-4 items-center">
              <Table className="w-8 h-8 text-green-600" />
              <div>
                <div className="font-semibold">Spreadsheet</div>
                <div
                  className={
                    emailData.spreadsheetFileName
                      ? "text-gray-500 break-words"
                      : "text-red-500 italic underline"
                  }
                >
                  {emailData.spreadsheetFileName || "No spreadsheet selected."}
                </div>
              </div>
            </div>
            <button
              onClick={() => setShowSpreadsheetModal(true)}
              className="mt-3 md:mt-0 bg-white shadow-md hover:shadow-lg text-green-500 hover:text-green-600 font-semibold border border-gray-200 px-4 py-1 rounded-full"
            >
              view
            </button>
          </div>
        </div>

        {/* Settings */}
        <div>
          <p className="text-xl font-bold">Settings</p>
        </div>
        <div className="grid gap-4 xl:grid-cols-2 2xl:grid-cols-3 mb-6">
          <div className="flex flex-col gap-4 w-full">
            <div className="font-semibold">Reply To</div>
            <div className="flex w-full justify-between items-center">
              <div className="flex items-center gap-2">
                <div>
                  <div className="w-8 h-8 flex items-center justify-center rounded-full bg-sky-950 text-white font-bold text-xl uppercase">
                    {emailData.replyTo ? emailData.replyTo.split("@")[0].split(".")[0][0] : "A"}
                  </div>
                </div>
                <div>
                  <div className="text-gray-500">
                    {emailData.replyTo || "awseducate.cloudambassador@gmail.com"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4 w-full">
            <div className="font-semibold">BCC</div>
            <div className="flex w-full items-start">
              <div className="flex flex-col items-start">
                <div className="flex flex-col gap-2">
                  {emailData.bcc && Array.isArray(emailData.bcc) && emailData.bcc.length > 0 ? (
                    emailData.bcc.map((bcc: string, idx: number) => (
                      <div className="flex items-center gap-2" key={idx}>
                        <div
                          className="w-8 h-8 flex items-center justify-center rounded-full bg-sky-950 text-white text-xl font-bold uppercase"
                          title={bcc}
                        >
                          {bcc.split("@")[0].split(".")[0][0] || "N"}
                        </div>
                        <p className="text-gray-500">{bcc}</p>
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center gap-2 opacity-30">
                      <User className="w-8 h-8 p-1 flex items-center justify-center rounded-full bg-sky-950 text-white text-xl font-bold" />
                      <p className="text-gray-500">No BCC</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4 w-full">
            <div className="font-semibold">CC</div>
            <div className="flex w-full items-start">
              <div className="flex flex-col items-start">
                <div className="flex flex-col gap-2">
                  {emailData.cc && Array.isArray(emailData.cc) && emailData.cc.length > 0 ? (
                    emailData.cc.map((cc: string, idx: number) => (
                      <div className="flex items-center gap-2" key={idx}>
                        <div
                          className="w-8 h-8 flex items-center justify-center rounded-full bg-sky-950 text-white text-xl font-bold uppercase"
                          title={cc}
                        >
                          {cc.split("@")[0].split(".")[0][0] || "N"}
                        </div>
                        <p className="text-gray-500">{cc}</p>
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center gap-2 opacity-30">
                      <User className="w-8 h-8 p-1 flex items-center justify-center rounded-full bg-sky-950 text-white text-xl font-bold" />
                      <p className="text-gray-500">No CC</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Attachments */}
        <div>
          <p className="text-xl font-bold">Attachments</p>
        </div>
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 mb-6">
          {emailData.attachments && emailData.attachments.length > 0 ? (
            emailData.attachments.map((attachment, idx) => (
              <button
                key={idx}
                className="flex flex-wrap items-center justify-between gap-2 p-4 bg-gray-50 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors"
                onClick={() => {
                  const link = document.createElement("a");
                  link.href = attachment.file_url;
                  link.download = attachment.file_name || "attachment";
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                }}
              >
                <div className="flex items-center gap-2">
                  <Paperclip className="w-5 h-5 text-sky-950" />
                  <span className="text-gray-700">{attachment.file_name}</span>
                </div>
                <Download className="w-5 h-5 text-sky-950" />
              </button>
            ))
          ) : (
            <div className="text-gray-500 italic">No attachments</div>
          )}
        </div>

        {/* Certification */}
        <div>
          <p className="text-xl font-bold">Certification</p>
        </div>
        <div>
          <div className="flex items-center gap-2 rounded-lg opacity-60">
            <div
              className={`p-1 rounded-full ${emailData.provideCertification === "yes" ? "bg-green-500" : "bg-red-500"}`}
            >
              {emailData.provideCertification === "yes" ? (
                <Check className="w-6 h-6 text-white" />
              ) : (
                <X className="w-6 h-6 text-white" />
              )}
            </div>
            <div className="">
              {emailData.provideCertification === "yes"
                ? "Certification will be generated for recipients."
                : "No certification will be generated."}
            </div>
          </div>
        </div>

        {trackingAvailable && (
          <div className="flex items-start gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4">
            <input
              type="checkbox"
              id="track-opens"
              aria-describedby="track-opens-help"
              checked={canTrack && trackOpens}
              onChange={event => setTrackOpens(event.target.checked)}
              disabled={!canTrack || stage !== "ready"}
              className="mt-1 h-4 w-4 shrink-0 rounded border-gray-300 text-sky-950 focus:ring-sky-800"
            />
            <div>
              <label htmlFor="track-opens" className="font-semibold text-gray-900">
                Track opens for this send
              </label>
              <p id="track-opens-help" className="mt-1 text-sm text-gray-600">
                {restriction ?? (
                  <>
                    {trackingPreview && (
                      <strong className="mb-1 block text-sky-950">
                        Preview test only. My spreadsheet must contain only the email address I
                        signed in with. By checking this box, I consent to open tracking and 90 days
                        of data retention. A tracking notice will be added to the email
                        automatically.
                      </strong>
                    )}
                    Add a small tracking image to each email. Email History shows the first and
                    latest loads, how often the image loaded, and the estimated open rate. Mail apps
                    can preload or block images, so this cannot confirm that someone read the email.
                  </>
                )}
              </p>
            </div>
          </div>
        )}

        {stage === "unconfirmed" && (
          <p role="alert" className="rounded-lg bg-amber-50 p-4 text-amber-900">
            {unconfirmedSubmission.message}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}

        {/* Modals */}
        <Modal
          isOpen={showSpreadsheetModal}
          onClose={() => setShowSpreadsheetModal(false)}
          title="Spreadsheet Preview"
        >
          {emailData.spreadsheetFileUrl ? (
            <SpreadsheetPreview fileUrl={emailData.spreadsheetFileUrl} readOnly />
          ) : (
            <p className="italic text-center text-slate-500">No spreadsheet available</p>
          )}
        </Modal>
        <Modal
          isOpen={showTemplateModal}
          onClose={() => setShowTemplateModal(false)}
          title="Template Preview"
        >
          {emailData.templateFileUrl ? (
            <TemplatePreview fileUrl={emailData.templateFileUrl} />
          ) : (
            <p className="italic text-center text-slate-500">No template available</p>
          )}
        </Modal>
      </div>

      {/* Actions */}
      <div className="flex justify-center md:justify-end gap-3 flex-wrap">
        {stage === "unconfirmed" ? (
          <Link
            href="/emailHistory"
            className="rounded-lg bg-sky-950 px-4 py-3 font-medium text-white hover:bg-sky-900"
          >
            Check Email History
          </Link>
        ) : (
          <button
            className={`px-4 py-3 text-base rounded-lg text-white font-medium flex items-center ${isSuccess ? "bg-green-600 hover:bg-green-700" : "bg-sky-950 hover:bg-sky-900"} ${isSubmitting ? "opacity-80" : ""}`}
            onClick={handleSend}
            disabled={isSubmitting || isSuccess}
          >
            {isSubmitting ? (
              <>
                <span className="loader mr-2" /> Sending...
              </>
            ) : isSuccess ? (
              <>
                <Check className="w-5 h-5" />
                Sent
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5" />
                Send
              </div>
            )}
          </button>
        )}
      </div>
    </>
  );
}
