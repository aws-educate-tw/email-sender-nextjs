"use client";
import { authenticatedFetch } from "@/lib/authenticated-fetch";
import { useEffect, useRef, useState } from "react";
import TipTap from "@/app/ui/emailService/tip-tap";
import { Check } from "lucide-react";
import cn from "classnames";
import { ArrowRight } from "lucide-react";
import { BACKEND_API_ENDPOINT } from "@/lib/api-paths";

const htmltemplateContent = ``;

interface EmailServiceTemplateEditorProps {
  onNext: () => void;
  templateFileUrl?: string | null;
  onSave?: (templateFileName: string, templateFileId: string, templateFileUrl: string) => void;
  onCampaignInserted?: (campaignId: string, deadline: Date, campaignStartTime: Date) => void;
  onRsvpButtonRemoved?: () => void;
  isRsvp?: boolean;
}

export default function EmailServiceTemplateEditor({
  onNext,
  templateFileUrl,
  onSave,
  onCampaignInserted,
  onRsvpButtonRemoved,
  isRsvp,
}: EmailServiceTemplateEditorProps) {
  const [content, setContent] = useState(htmltemplateContent);
  const [originalContent, setOriginalContent] = useState(htmltemplateContent);
  const [templateName, setTemplateName] = useState("");
  const [saveButtonState, setSaveButtonState] = useState<"idle" | "saved" | "error">("idle");
  const [isUploading, setIsUploading] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [templateLoad, setTemplateLoad] = useState<{
    url: string;
    status: "ready" | "error";
  } | null>(null);
  const editRevision = useRef(0);
  const isTemplateReady =
    !templateFileUrl || (templateLoad?.url === templateFileUrl && templateLoad.status === "ready");
  const templateLoadFailed =
    templateLoad?.url === templateFileUrl && templateLoad?.status === "error";

  useEffect(() => {
    if (!templateFileUrl) {
      setTemplateLoad(null);
      setOriginalContent(htmltemplateContent);
      setHasChanges(false);
      return;
    }

    const controller = new AbortController();
    fetch(templateFileUrl, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error(`Template load failed: ${response.status}`);
        return response.text();
      })
      .then(htmlContent => {
        if (controller.signal.aborted) return;
        setContent(htmlContent);
        setOriginalContent(htmlContent);
        setHasChanges(false);
        setTemplateLoad({ url: templateFileUrl, status: "ready" });
      })
      .catch(error => {
        if (controller.signal.aborted) return;
        console.error("Error fetching template file:", error);
        setTemplateLoad({ url: templateFileUrl, status: "error" });
      });

    return () => controller.abort();
  }, [templateFileUrl]);

  const handleContentChange = (newContent: string) => {
    editRevision.current += 1;
    setContent(newContent);
    setHasChanges(newContent !== originalContent);
    if (saveButtonState === "saved") {
      setSaveButtonState("idle");
    }
    if (isRsvp && !newContent.includes('data-button-type="campaign-attendance"')) {
      onRsvpButtonRemoved?.();
    }
  };

  // Upload base64 image to S3 and return the S3 URL
  const uploadBase64ImageToS3 = async (base64Data: string): Promise<string | null> => {
    try {
      // Extract the data from base64 string
      const matches = base64Data.match(/^data:([A-Za-z0-9-+/]+);base64,(.+)$/);
      if (!matches || matches.length !== 3) {
        throw new Error("Invalid base64 data");
      }

      const mimeType = matches[1];
      const base64Content = matches[2];

      // Convert base64 to blob
      const byteCharacters = atob(base64Content);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: mimeType });

      // Generate a unique filename with validated extension
      const knownImageExtensions = ["png", "jpg", "jpeg", "gif", "bmp", "webp", "svg"];
      let extension = "png";
      if (typeof mimeType === "string" && mimeType.includes("/")) {
        const ext = mimeType.split("/")[1].toLowerCase();
        if (knownImageExtensions.includes(ext)) {
          extension = ext;
        }
      }

      const safeTemplateName =
        templateName && templateName.trim() ? templateName.trim() : "template";
      const timestamp = Date.now();
      const randomStr = Math.random().toString(36).substring(2, 8);
      const fileName = `${safeTemplateName}_image_${timestamp}_${randomStr}.${extension}`;

      // Upload to S3
      const formData = new FormData();
      formData.append("file", blob, fileName);

      const url = new URL(`${BACKEND_API_ENDPOINT}/upload-multiple-file`, window.location.origin);
      const response = await authenticatedFetch(url.toString(), {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.status}`);
      }

      const result = await response.json();
      return result?.files?.[0]?.file_url || null;
    } catch (error) {
      console.error("Failed to upload image:", error);
      return null;
    }
  };

  // Process content and upload all base64 images to S3
  const processImagesAndUpload = async (htmlContent: string): Promise<string> => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlContent, "text/html");
    const images = doc.querySelectorAll("img");

    // Upload all base64 images
    const uploadPromises: Promise<void>[] = [];

    images.forEach(img => {
      const src = img.getAttribute("src");
      if (src && src.startsWith("data:")) {
        // This is a base64 image, upload it
        const uploadPromise = uploadBase64ImageToS3(src).then(s3Url => {
          if (s3Url) {
            img.setAttribute("src", s3Url);
          } else {
            // Log or collect failed upload, or throw error
            throw new Error(`Failed to upload image: ${src.substring(0, 50)}...`);
          }
        });
        uploadPromises.push(uploadPromise);
      }
    });

    // Wait for all uploads to complete
    await Promise.all(uploadPromises);

    // Return the updated HTML
    return doc.body.innerHTML;
  };

  const validateRsvpDeadlines = () => {
    const template = document.createElement("template");
    template.innerHTML = content;
    const rsvpButtons = template.content.querySelectorAll(
      'a[data-button-type="campaign-attendance"][data-deadline], a[data-campaign-id][data-deadline]'
    );
    const now = Date.now();
    const expiredButton = Array.from(rsvpButtons).find(button => {
      const deadline = button.getAttribute("data-deadline")?.trim() ?? "";
      const dateTime = deadline.replace(" ", "T");
      // Older templates store YYYY-MM-DD HH:mm. Interpret those values in Taipei time.
      const isLegacyDeadline = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(dateTime);
      return Date.parse(isLegacyDeadline ? `${dateTime}+08:00` : dateTime) <= now;
    });

    if (!expiredButton) return true;

    const campaign =
      expiredButton.getAttribute("data-campaign-name")?.trim() ||
      expiredButton.getAttribute("data-campaign-id")?.trim();
    const eventLabel = campaign ? `The RSVP event “${campaign}”` : "An RSVP event in this template";
    alert(
      `${eventLabel} has an expired response deadline. Remove its RSVP button or use an event or template with a valid deadline.`
    );
    setSaveButtonState("idle");
    return false;
  };

  const handleUpload = async () => {
    if (isUploading || !isTemplateReady || !validateRsvpDeadlines()) return false;

    if (!templateName || templateName.trim() === "") {
      console.error("Template name is required");
      setSaveButtonState("error");
      setTimeout(() => {
        setSaveButtonState("idle");
      }, 3000);
      return false;
    }

    const saveFileName = templateName.trim();
    const revisionBeingSaved = editRevision.current;

    const preserveEmptyLines = (content: string): string => {
      return (
        content
          // 將已有的空段落轉換為包含 &nbsp; 的格式
          .replace(/<p>\s*<\/p>/g, "<p>&nbsp;</p>")
          // 處理連續空行，但保留它們
          .replace(/(<p>&nbsp;<\/p>)+/g, match => match)
          // 確保段落之間有換行符號
          .replace(/<\/p><p>/g, "</p>\n<p>")
      );
    };

    let formattedContent = preserveEmptyLines(content);

    // Upload all base64 images to S3 and replace with S3 URLs
    setIsUploading(true);
    try {
      formattedContent = await processImagesAndUpload(formattedContent);
    } catch (error) {
      console.error("Failed to process images:", error);
      alert("Failed to upload images. Please try again.");
      setSaveButtonState("error");
      setTimeout(() => {
        setSaveButtonState("idle");
      }, 3000);
      setIsUploading(false);
      return false;
    }

    const html = `
    <!DOCTYPE html>
    <html lang="zh-TW">
    <head>
        <meta charset="UTF-8">
        <title>加入 AWS Educate Taiwan 雲端校園大使證照陪跑計畫</title>
    </head>
    <body>
        ${formattedContent}
    </body>
    </html>`;
    const blob = new Blob([html], { type: "text/html" });
    const fileName = `${saveFileName}.html`;
    const formData = new FormData();
    formData.append("file", blob, fileName);

    try {
      const url = new URL(`${BACKEND_API_ENDPOINT}/upload-multiple-file`, window.location.origin);
      const response = await authenticatedFetch(url.toString(), {
        method: "POST",
        body: formData,
      });
      if (!response.ok) {
        throw new Error(`Upload failed: ${response.status}`);
      }
      const result = await response.json();
      if (editRevision.current !== revisionBeingSaved) {
        alert("The template changed while it was saving. Save again to include your latest edits.");
        return false;
      }

      // Show "Saved" button state
      setSaveButtonState("saved");

      // Update original content and reset changes flag
      setOriginalContent(content);
      setHasChanges(false);

      // Extract file_id from the response and pass it to the onSave callback
      const templateFileName = result?.files?.[0]?.file_name;
      const templateFileId = result?.files?.[0]?.file_id;
      const templateFileUrl = result?.files?.[0]?.file_url;

      // Call the onSave callback if provided
      if (onSave) {
        onSave(templateFileName, templateFileId, templateFileUrl);
      }
      return true;
    } catch (error) {
      console.error("Upload failed:", error);
      setSaveButtonState("error");
      setTimeout(() => {
        setSaveButtonState("idle");
      }, 3000);
      return false;
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveTemplate = () => {
    if (saveButtonState === "saved") return;
    handleUpload();
  };

  const handleNextClick = async () => {
    if (isUploading || !isTemplateReady) return;

    if (hasChanges) {
      if (!(await handleUpload())) return;
    } else if (!validateRsvpDeadlines()) {
      return;
    }

    // If no changes or already saved, proceed to next step
    if (onNext) {
      onNext();
    } else {
      // Fallback to a default action if onNext is not provided
      console.warn("onNext callback is not provided, redirecting to recipients page.");
      window.location.href = "/emailService";
    }
  };

  return (
    <div>
      <div className="flex flex-col justify-center items-start"></div>
      {!isTemplateReady && (
        <p role={templateLoadFailed ? "alert" : "status"}>
          {templateLoadFailed
            ? "Could not load the template. Return to template selection and try again."
            : "Loading template..."}
        </p>
      )}
      <div hidden={!isTemplateReady}>
        <TipTap
          content={content}
          onChange={handleContentChange}
          onCampaignInserted={onCampaignInserted}
        />
      </div>
      <div className="flex flex-wrap justify-end gap-3 items-center h-12">
        {/* Template Name Input */}
        <div className="relative flex items-center w-60 h-full">
          <input
            type="text"
            placeholder="Enter file name"
            value={templateName}
            onChange={e => {
              // 自動移除 .html 後綴
              const value = e.target.value.replace(/\.html$/i, "");
              setTemplateName(value);
            }}
            className="w-full rounded-md border border-gray-300 pl-3 pr-14 py-2 text-base focus:outline focus:ring-2 focus:ring-sky-950 h-full"
          />
          <span className="absolute right-3 text-gray-500 text-sm pointer-events-none">.html</span>
        </div>

        {/* Save Template Button */}
        {isUploading ? (
          <button
            className="rounded-md bg-gray-500 px-4 py-3 text-base font-medium text-white transition-colors"
            disabled
          >
            Saving...
          </button>
        ) : saveButtonState === "saved" ? (
          <button
            className="flex items-center justify-center rounded-md bg-green-600 hover:bg-green-700 px-4 py-3 text-base font-medium text-white transition-colors"
            disabled
          >
            <Check className="mr-2" size={20} /> Saved
          </button>
        ) : (
          <button
            onClick={handleSaveTemplate}
            disabled={!isTemplateReady || templateName.trim() === ""}
            className={cn(
              "flex items-center justify-center rounded-md px-4 py-3 text-base font-medium text-white transition-colors",
              saveButtonState === "error"
                ? "bg-red-600 hover:bg-red-700"
                : "bg-[#1a2f4a] hover:bg-[#1a2f4a]/90 disabled:bg-gray-400"
            )}
          >
            Save Template
          </button>
        )}

        {/* Next Button */}
        <button
          onClick={handleNextClick}
          disabled={isUploading || !isTemplateReady}
          className="flex items-center gap-2 rounded-md bg-[#1a2f4a] px-4 py-3 text-base font-medium text-white transition-colors hover:bg-[#1a2f4a]/90 disabled:cursor-not-allowed disabled:bg-gray-400"
        >
          Next
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
