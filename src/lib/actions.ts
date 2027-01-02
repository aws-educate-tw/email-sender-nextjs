"use server";
import { cookies, headers } from "next/headers";
import { clearSharedLogin, SHARED_LOGIN_COOKIE } from "@/lib/shared-login-cookies";
import { logoutUrl, settings } from "@/app/login/passkey/flow";
import { redirect } from "next/navigation";
import { expiredLoginUrl } from "@/lib/login-return";
import { allowLoginAction, loginRetryMessage, loginSourceHeaders } from "@/lib/login-preview";
import { z } from "zod";
import {
  ACCESS_TOKEN_COOKIE,
  TOKEN_EXPIRY_COOKIE,
  TOKEN_MAX_AGE_SECONDS,
  getTokenExpiryTime,
} from "@/lib/auth-cookies";
import {
  AuthenticationError,
  authenticatedBackendFetch,
  getBackendApiUrl,
} from "@/lib/backend-api-client";

const formSchema = z.object({
  subject: z.string().min(1, "Subject is required"),
  display_name: z.string().min(1, "Display name is required"),
  template_file_id: z.string().min(1, "Template file ID is required"),
  spreadsheet_file_id: z.string().min(1, "Spreadsheet file ID is required"),
  recipient_source: z.string().min(1, "Recipient source is required"),
  sender_local_part: z.string().optional(),
  reply_to: z.string().email("Invalid email address").optional(),
  bcc: z.array(z.string().email("Invalid email address")).optional(),
  cc: z.array(z.string().email("Invalid email address")).optional(),
  attachment_file_ids: z.array(z.string()).optional(),
  is_generate_certificate: z.boolean().optional(),
  run_type: z.string().optional(),
  campaign_id: z.string().optional(),
  campaign_start_time: z.string().optional(),
  registration_deadline: z.string().optional(),
});

const loginSchema = z.object({
  account: z.string().min(1, "Account is required"),
  password: z.string().min(1, "Password is required"),
});

const changePasswordSchema = z
  .object({
    account: z.string().min(1, "Account is required"),
    new_password: z.string().min(1, "Password is required"),
    session: z.string().optional(),
    verification_code: z.string().optional(),
  })
  .refine(data => data.session || data.verification_code, {
    message: "Either session or verification code must be provided",
    path: ["session", "verification_code"], // Optional path for the error message
  });

const webhookFormSchema = z.object({
  subject: z.string().min(1, "Subject is required"),
  display_name: z.string().min(1, "Display name is required"), // This is actually optional.
  template_file_id: z.string().min(1, "Template file ID is required"),
  surveycake_link: z.string().min(1, "Surveycake link is required"),
  hash_key: z.string().min(1, "Hash key is required"),
  iv_key: z.string().min(1, "IV key is required"),
  webhook_type: z.string().min(1, "Webhook type is required"),
  webhook_name: z.string().optional(),
  sender_local_part: z.string().optional(),
  reply_to: z.string().email("Invalid email address").optional(),
  bcc: z.array(z.string().email("Invalid email address")).optional(),
  cc: z.array(z.string().email("Invalid email address")).optional(),
  attachment_file_ids: z.array(z.string()).optional(),
});

const authCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: TOKEN_MAX_AGE_SECONDS,
};

export async function submitForm(data: string) {
  const parsedData = JSON.parse(data);
  const validation = formSchema.safeParse(parsedData);
  if (!validation.success) {
    return {
      status: "error",
      message: "Validation failed",
      errors: validation.error.errors.map(err => ({
        path: err.path.join("."),
        message: err.message,
      })),
    };
  }

  try {
    const response = await authenticatedBackendFetch("send-email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(validation.data),
    });
    console.log("response", response);

    const result = await response.json();
    console.log("result", result);
    return {
      status: result.status,
      message: result.message,
      request_id: result.request_id,
      timestamp: result.timestamp,
      sqs_message_id: result.sqs_message_id,
    };
  } catch (error: any) {
    if (error instanceof AuthenticationError) {
      redirect(expiredLoginUrl("/emailService"));
    }
    return {
      status: "error",
      message: "Error: Failed to Send Form Data. Please try again.",
      error: error.message,
    };
  }
}

export async function submitLogin(data: string, source?: string) {
  if (!allowLoginAction(headers())) {
    return { message: "Sign-in is disabled in previews." };
  }
  const parsedData = JSON.parse(data);
  const validation = loginSchema.safeParse(parsedData);

  if (!validation.success) {
    return {
      message: "Validation failed",
      errors: validation.error.errors.map(err => ({
        path: err.path.join("."),
        message: err.message,
      })),
    };
  }

  try {
    const response = await fetch(getBackendApiUrl("auth/login"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      ...(process.env.TPET_LOGIN_PREVIEW_ORIGIN && { redirect: "error" as const }),
      // The password route traverses CloudFront before reaching the dev gateway.
      body: JSON.stringify({
        ...validation.data,
        login_source: loginSourceHeaders(headers(), source)["X-TPET-Source"],
      }),
    });

    const retry = loginRetryMessage(response);
    if (retry) return { message: retry };
    const result = await response.json();

    if (!response.ok) {
      return {
        message: result.message || "Error: Failed to Login. Please try again.",
      };
    }

    if (result.challengeName === "NEW_PASSWORD_REQUIRED") {
      return {
        message: result.message || "New password required",
        challengeName: result.challengeName,
        session: result.session,
        challengeParameters: result.challengeParameters,
      };
    }

    if (result.message === "Password reset required for the user") {
      return {
        message: result.message,
      };
    }

    const tokenExpiryTime = getTokenExpiryTime().toString();
    clearSharedLogin();
    cookies().set(ACCESS_TOKEN_COOKIE, result.access_token, authCookieOptions);
    cookies().set(TOKEN_EXPIRY_COOKIE, tokenExpiryTime, authCookieOptions);

    return {
      success: true,
      message: result.message || "Login successful",
    };
  } catch (error: any) {
    console.error("Login request failed");
    return {
      message: "Error: Failed to Login. Please try again.",
      error: error.message,
    };
  }
}

export async function submitLogout() {
  const shared = cookies().get(SHARED_LOGIN_COOKIE)?.value === "1";
  clearSharedLogin();
  cookies().delete(ACCESS_TOKEN_COOKIE);
  cookies().delete(TOKEN_EXPIRY_COOKIE);
  const config = shared && settings(headers().get("host"));
  return config ? logoutUrl(config) : null;
}

export async function submitChangePassword(data: string) {
  if (!allowLoginAction(headers())) {
    return { message: "Password changes are disabled in previews." };
  }
  const parsedData = JSON.parse(data);
  const validation = changePasswordSchema.safeParse(parsedData);

  if (!validation.success) {
    return {
      message: "Validation failed",
      errors: validation.error.errors.map(err => ({
        path: err.path.join("."),
        message: err.message,
      })),
    };
  }

  try {
    const response = await fetch(getBackendApiUrl("auth/change-password"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(validation.data),
    });

    const result = await response.json();

    if (!response.ok) {
      return {
        message: result.message || "Error: Failed to Change Password. Please try again.",
      };
    }

    return {
      message: result.message || "Password changed successfully",
    };
  } catch (error: any) {
    return {
      message: "Error: Failed to Change Password. Please try again.",
      error: error.message,
    };
  }
}

export async function submitWebhookForm(data: string) {
  const parsedData = JSON.parse(data);
  const validation = webhookFormSchema.safeParse(parsedData);
  if (!validation.success) {
    return {
      status: "error",
      message: "Validation failed",
      errors: validation.error.errors.map(err => ({
        path: err.path.join("."),
        message: err.message,
      })),
    };
  }

  try {
    const response = await authenticatedBackendFetch("webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(validation.data),
    });

    // Deal with the error response
    if (!response.ok) {
      const errorResponse = await response.json();
      console.error("API responded with an error:", errorResponse);
      return {
        status: "error",
        message: errorResponse.message || "Failed to create webhook.",
      };
    }

    // Deal with the success response
    const result = await response.json();
    return {
      status: "success",
      message: result.message || "Webhook created successfully.",
      data: {
        webhook_id: result.webhook_id,
        webhook_url: result.webhook_url,
      },
    };
  } catch (error: any) {
    if (error instanceof AuthenticationError) {
      redirect(expiredLoginUrl("/webhookService"));
    }
    console.error("Error during API call:", error);
    return {
      status: "error",
      message: "An unexpected error occurred while creating the webhook.",
      debugInfo: error.message,
    };
  }
}
