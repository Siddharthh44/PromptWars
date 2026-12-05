import { NextRequest, NextResponse } from "next/server";
import { analyzeUrl } from "@/lib/domain-analysis";
import { analyzeScreenshotWithGemini } from "@/lib/gemini";
import { validateUploadedImageBytes } from "@/lib/image-validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { MAX_URL_LENGTH, analysisResponseSchema } from "@/lib/schemas";
import { computeVerdict } from "@/lib/scoring";
import type {
  AiExecutionStatus,
  DomainAnalysisResult,
  GeminiScreenshotAnalysis,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 25;

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function errorJson(message: string, status: number, retryAfter?: number) {
  const headers: Record<string, string> = {
    "Cache-Control": "no-store",
  };
  if (retryAfter) {
    headers["Retry-After"] = String(retryAfter);
  }
  return NextResponse.json({ error: message }, { status, headers });
}

export async function POST(request: NextRequest) {
  const rate = checkRateLimit(getClientIp(request));
  if (!rate.allowed) {
    return errorJson(
      "Too many checks right now. Please wait a few minutes and try again.",
      429,
      rate.retryAfterSeconds,
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorJson(
      "Invalid submission format. Please use the checker form.",
      400,
    );
  }

  const rawUrlField = formData.get("url");
  const rawImageField = formData.get("image");

  if (rawUrlField !== null && typeof rawUrlField !== "string") {
    return errorJson("The website link field must be text.", 400);
  }

  const trimmedUrl = typeof rawUrlField === "string" ? rawUrlField.trim() : "";
  const hasUrl = trimmedUrl.length > 0;

  if (trimmedUrl.length > MAX_URL_LENGTH) {
    return errorJson(
      `The website link must be at most ${MAX_URL_LENGTH} characters.`,
      400,
    );
  }

  let hasImage = false;
  let imageBytes: Uint8Array | null = null;
  let validatedMime: string | null = null;

  if (rawImageField !== null) {
    if (typeof rawImageField === "string") {
      if (rawImageField.trim().length > 0) {
        return errorJson("The uploaded screenshot field is invalid.", 400);
      }
    } else if (typeof rawImageField.arrayBuffer === "function") {
      if (rawImageField.size > 0 || rawImageField.name) {
        hasImage = true;
        const arrayBuf = await rawImageField.arrayBuffer();
        const bytes = new Uint8Array(arrayBuf);
        const validation = validateUploadedImageBytes(bytes, rawImageField.type);
        if (!validation.valid || !validation.mimeType) {
          return errorJson(
            validation.error ?? "Invalid screenshot image.",
            validation.statusCode ?? 400,
          );
        }
        imageBytes = bytes;
        validatedMime = validation.mimeType;
      }
    } else {
      return errorJson("The uploaded screenshot field is invalid.", 400);
    }
  }

  if (!hasUrl && !hasImage) {
    return errorJson(
      "Please provide a website link, a screenshot, or both.",
      400,
    );
  }

  let domainAnalysis: DomainAnalysisResult | null = null;
  if (hasUrl) {
    domainAnalysis = analyzeUrl(trimmedUrl);
    if (!domainAnalysis.valid) {
      return errorJson(
        domainAnalysis.error ?? "Please enter a valid website address.",
        400,
      );
    }
  }

  let aiStatus: AiExecutionStatus = "not_requested";
  let geminiAnalysis: GeminiScreenshotAnalysis | null = null;

  if (hasImage && imageBytes && validatedMime) {
    const outcome = await analyzeScreenshotWithGemini({
      imageBytes,
      mimeType: validatedMime,
      domainAnalysis,
    });
    aiStatus = outcome.status;
    geminiAnalysis = outcome.analysis;
  }

  const result = computeVerdict({
    domainAnalysis,
    geminiAnalysis,
    aiStatus,
    hasUrl,
    hasImage,
  });

  const validatedResponse = analysisResponseSchema.safeParse(result);
  if (!validatedResponse.success) {
    return errorJson(
      "Could not format the check result safely. Please try again.",
      500,
    );
  }

  return NextResponse.json(validatedResponse.data, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
