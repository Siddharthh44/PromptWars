import { z } from "zod";

export const MAX_URL_LENGTH = 2048;
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const geminiScreenshotAnalysisSchema = z.object({
  claimedBrand: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .nullable()
    .catch(null),
  brandConfidence: z.number().min(0).max(1),
  pageType: z
    .enum([
      "bank",
      "government",
      "courier",
      "shopping",
      "payment",
      "advertisement",
      "unknown",
    ])
    .catch("unknown"),
  requestedActions: z
    .array(
      z.enum([
        "credentials",
        "otp",
        "payment",
        "card_details",
        "download",
        "phone_call",
        "other",
      ]),
    )
    .max(5)
    .catch([]),
  visualImpersonation: z.boolean(),
  urgencyDetected: z.boolean(),
  suspiciousDownload: z.boolean(),
  evidence: z
    .array(z.string().trim().min(1).max(160))
    .max(3)
    .catch([]),
  summary: z.string().trim().min(1).max(240),
});

export const analysisResponseSchema = z.object({
  verdict: z.enum(["danger", "caution", "no_obvious_mismatch"]),
  headline: z.string().trim().min(1).max(140),
  summary: z.string().trim().min(1).max(280),
  claimedBrand: z.string().trim().max(80).nullable(),
  submittedHost: z.string().trim().max(255).nullable(),
  officialDomains: z.array(z.string().trim().max(120)).max(5),
  officialUrl: z.string().url().nullable(),
  evidence: z.array(z.string().trim().min(1).max(180)).max(3),
  recommendedActions: z.array(z.string().trim().min(1).max(160)).max(3),
  analysisMode: z.enum([
    "url_and_image",
    "url_only",
    "image_only",
    "rules_only",
  ]),
  limitations: z.string().trim().min(1).max(240),
  requestId: z.string().trim().min(1).max(64),
});
