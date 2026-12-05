import { MAX_IMAGE_BYTES } from "./schemas";

export type SupportedImageMimeType = "image/png" | "image/jpeg" | "image/webp";

export interface ImageValidationResult {
  valid: boolean;
  mimeType?: SupportedImageMimeType;
  statusCode?: 400 | 413 | 415;
  error?: string;
}

/**
 * Inspects leading magic bytes so file validation does not rely on
 * client-supplied filename extensions or Content-Type headers.
 */
export function detectImageMimeFromBytes(
  bytes: Uint8Array,
): SupportedImageMimeType | null {
  if (bytes.byteLength < 12) {
    return null;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // WebP: "RIFF" at 0..3 and "WEBP" at 8..11
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export function validateUploadedImageBytes(
  bytes: Uint8Array,
  declaredMimeType?: string,
): ImageValidationResult {
  if (bytes.byteLength === 0) {
    return {
      valid: false,
      statusCode: 400,
      error: "The uploaded screenshot file is empty.",
    };
  }

  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      statusCode: 413,
      error:
        "The screenshot is larger than 2 MB. Please choose a smaller image.",
    };
  }

  const detectedMime = detectImageMimeFromBytes(bytes);
  if (!detectedMime) {
    return {
      valid: false,
      statusCode: 415,
      error:
        "Unsupported file format. Please upload a PNG, JPEG, or WebP screenshot.",
    };
  }

  // If the client explicitly declared a non-image or SVG/HTML/PDF MIME type,
  // reject even if spoofed, though magic bytes already rule out SVG/HTML/PDF.
  if (
    declaredMimeType &&
    declaredMimeType !== "application/octet-stream" &&
    !["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(
      declaredMimeType.toLowerCase(),
    )
  ) {
    return {
      valid: false,
      statusCode: 415,
      error:
        "Unsupported file format. Please upload a PNG, JPEG, or WebP screenshot.",
    };
  }

  return {
    valid: true,
    mimeType: detectedMime,
  };
}
