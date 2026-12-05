import { describe, expect, it } from "vitest";
import { validateUploadedImageBytes } from "@/lib/image-validation";
import { MAX_IMAGE_BYTES } from "@/lib/schemas";

const PNG_HEADER = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const JPEG_HEADER = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const WEBP_HEADER = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

describe("validateUploadedImageBytes", () => {
  it("accepts valid PNG, JPEG, and WebP magic bytes under 2 MB", () => {
    expect(validateUploadedImageBytes(PNG_HEADER, "image/png")).toEqual({
      valid: true,
      mimeType: "image/png",
    });
    expect(validateUploadedImageBytes(JPEG_HEADER, "image/jpeg")).toEqual({
      valid: true,
      mimeType: "image/jpeg",
    });
    expect(validateUploadedImageBytes(WEBP_HEADER, "image/webp")).toEqual({
      valid: true,
      mimeType: "image/webp",
    });
  });

  it("rejects empty image buffer with 400", () => {
    const res = validateUploadedImageBytes(new Uint8Array(0), "image/png");
    expect(res.valid).toBe(false);
    expect(res.statusCode).toBe(400);
  });

  it("rejects images over 2 MB with 413", () => {
    const oversized = new Uint8Array(MAX_IMAGE_BYTES + 1);
    oversized.set(PNG_HEADER, 0);
    const res = validateUploadedImageBytes(oversized, "image/png");
    expect(res.valid).toBe(false);
    expect(res.statusCode).toBe(413);
  });

  it("rejects SVG content even if declared MIME type is spoofed as image/png", () => {
    const svgBytes = new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    );
    const res = validateUploadedImageBytes(svgBytes, "image/png");
    expect(res.valid).toBe(false);
    expect(res.statusCode).toBe(415);
  });

  it("rejects PDF or HTML payloads with 415", () => {
    const pdfBytes = new TextEncoder().encode("%PDF-1.7 fake payload");
    const htmlBytes = new TextEncoder().encode("<!doctype html><html></html>");
    expect(validateUploadedImageBytes(pdfBytes, "application/pdf").statusCode).toBe(
      415,
    );
    expect(validateUploadedImageBytes(htmlBytes, "text/html").statusCode).toBe(
      415,
    );
  });
});
