import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/analyze/route";
import { MAX_IMAGE_BYTES } from "@/lib/schemas";

function buildRequest(formData: FormData, ip = "198.51.100.1"): NextRequest {
  return new NextRequest("http://localhost:3000/api/analyze", {
    method: "POST",
    body: formData,
    headers: {
      "x-forwarded-for": ip,
    },
  });
}

describe("POST /api/analyze", () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    if (originalGeminiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalGeminiKey;
    }
  });

  it("returns 400 when neither url nor image is provided", async () => {
    const fd = new FormData();
    const res = await POST(buildRequest(fd, "198.51.100.2"));
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid URL scheme", async () => {
    const fd = new FormData();
    fd.append("url", "javascript:alert(1)");
    const res = await POST(buildRequest(fd, "198.51.100.3"));
    expect(res.status).toBe(400);
  });

  it("returns 415 when an SVG file is disguised as PNG", async () => {
    const fd = new FormData();
    const fakePng = new File(
      ['<svg xmlns="http://www.w3.org/2000/svg"></svg>'],
      "evil.png",
      { type: "image/png" },
    );
    fd.append("image", fakePng);
    const res = await POST(buildRequest(fd, "198.51.100.4"));
    expect(res.status).toBe(415);
  });

  it("returns 413 when uploaded image exceeds 2 MB", async () => {
    const fd = new FormData();
    const big = new Uint8Array(MAX_IMAGE_BYTES + 100);
    big.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    const file = new File([big], "big.png", { type: "image/png" });
    fd.append("image", file);
    const res = await POST(buildRequest(fd, "198.51.100.5"));
    expect(res.status).toBe(413);
  });

  it("returns 200 no_obvious_mismatch for official SBI URL", async () => {
    const fd = new FormData();
    fd.append("url", "https://sbi.bank.in");
    const res = await POST(buildRequest(fd, "198.51.100.6"));
    expect(res.status).toBe(200);
    const json = (await res.json()) as { verdict: string; officialUrl: string };
    expect(json.verdict).toBe("no_obvious_mismatch");
    expect(json.officialUrl).toBe("https://sbi.bank.in");
  });

  it("degrades gracefully without error when GEMINI_API_KEY is absent for synthetic sample", async () => {
    delete process.env.GEMINI_API_KEY;
    const samplePath = path.resolve(
      process.cwd(),
      "public/examples/fake-sbi-kyc.png",
    );
    const pngBytes = fs.readFileSync(samplePath);
    const fd = new FormData();
    fd.append("url", "https://sbi-kyc-update.example/verify-account");
    fd.append(
      "image",
      new File([pngBytes], "fake-sbi-kyc.png", { type: "image/png" }),
    );

    const res = await POST(buildRequest(fd, "198.51.100.7"));
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      verdict: string;
      analysisMode: string;
      officialUrl: string;
    };
    expect(json.verdict).toBe("danger");
    expect(json.analysisMode).toBe("rules_only");
    expect(json.officialUrl).toBe("https://sbi.bank.in");
  });
});
