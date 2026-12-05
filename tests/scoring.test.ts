import { describe, expect, it } from "vitest";
import { analyzeUrl } from "@/lib/domain-analysis";
import { computeVerdict } from "@/lib/scoring";
import type { GeminiScreenshotAnalysis } from "@/lib/types";

describe("computeVerdict — verdict & fallback behavior", () => {
  it("returns danger when Gemini identifies SBI on an unrelated domain", () => {
    const domain = analyzeUrl("https://unrelated-portal.example/form");
    const gemini: GeminiScreenshotAnalysis = {
      claimedBrand: "State Bank of India",
      brandConfidence: 0.95,
      pageType: "bank",
      requestedActions: ["credentials", "otp"],
      visualImpersonation: true,
      urgencyDetected: true,
      suspiciousDownload: false,
      evidence: [
        "Displays State Bank of India branding and KYC warning.",
        "Requests account number, password, and 6-digit OTP.",
      ],
      summary: "The screenshot shows an urgent SBI KYC verification form.",
    };

    const res = computeVerdict({
      domainAnalysis: domain,
      geminiAnalysis: gemini,
      aiStatus: "succeeded",
      hasUrl: true,
      hasImage: true,
    });

    expect(res.verdict).toBe("danger");
    expect(res.claimedBrand).toBe("State Bank of India");
    expect(res.officialUrl).toBe("https://sbi.bank.in");
    expect(res.evidence.length).toBeLessThanOrEqual(3);
    expect(res.recommendedActions.length).toBeLessThanOrEqual(3);
  });

  it("returns danger for deceptive subdomain URL even without screenshot", () => {
    const domain = analyzeUrl("https://sbi.bank.in.evil.example/login");
    const res = computeVerdict({
      domainAnalysis: domain,
      geminiAnalysis: null,
      aiStatus: "not_requested",
      hasUrl: true,
      hasImage: false,
    });

    expect(res.verdict).toBe("danger");
    expect(res.officialUrl).toBe("https://sbi.bank.in");
  });

  it("returns danger for embedded credentials URL sbi.co.in@evil.example", () => {
    const domain = analyzeUrl("https://sbi.co.in@evil.example");
    const res = computeVerdict({
      domainAnalysis: domain,
      geminiAnalysis: null,
      aiStatus: "not_requested",
      hasUrl: true,
      hasImage: false,
    });

    expect(res.verdict).toBe("danger");
  });

  it("returns caution (not false-safe) when AI fails on an untrusted domain", () => {
    const domain = analyzeUrl("https://unknown-portal.example");
    const res = computeVerdict({
      domainAnalysis: domain,
      geminiAnalysis: null,
      aiStatus: "failed",
      hasUrl: true,
      hasImage: true,
    });

    expect(res.verdict).toBe("caution");
    expect(res.analysisMode).toBe("rules_only");
  });

  it("returns caution when AI is unavailable even if official URL was paired with an uninspected screenshot", () => {
    const domain = analyzeUrl("https://sbi.bank.in");
    const res = computeVerdict({
      domainAnalysis: domain,
      geminiAnalysis: null,
      aiStatus: "unavailable",
      hasUrl: true,
      hasImage: true,
    });

    expect(res.verdict).toBe("caution");
    expect(res.analysisMode).toBe("rules_only");
  });

  it("returns caution for URL-only on an unknown non-official domain", () => {
    const domain = analyzeUrl("https://some-random-site.example");
    const res = computeVerdict({
      domainAnalysis: domain,
      geminiAnalysis: null,
      aiStatus: "not_requested",
      hasUrl: true,
      hasImage: false,
    });

    expect(res.verdict).toBe("caution");
  });

  it("returns caution for URL shorteners", () => {
    const domain = analyzeUrl("https://bit.ly/offer123");
    const res = computeVerdict({
      domainAnalysis: domain,
      geminiAnalysis: null,
      aiStatus: "not_requested",
      hasUrl: true,
      hasImage: false,
    });

    expect(res.verdict).toBe("caution");
  });

  it("returns caution for screenshot-only with ambiguous/no brand", () => {
    const gemini: GeminiScreenshotAnalysis = {
      claimedBrand: null,
      brandConfidence: 0.1,
      pageType: "unknown",
      requestedActions: [],
      visualImpersonation: false,
      urgencyDetected: false,
      suspiciousDownload: false,
      evidence: ["Shows a generic login form without a clear brand name."],
      summary: "Generic login page without visible domain.",
    };

    const res = computeVerdict({
      domainAnalysis: null,
      geminiAnalysis: gemini,
      aiStatus: "succeeded",
      hasUrl: false,
      hasImage: true,
    });

    expect(res.verdict).toBe("caution");
  });

  it("returns no_obvious_mismatch for official domain URL-only and includes non-guarantee warning", () => {
    const domain = analyzeUrl("https://sbi.bank.in");
    const res = computeVerdict({
      domainAnalysis: domain,
      geminiAnalysis: null,
      aiStatus: "not_requested",
      hasUrl: true,
      hasImage: false,
    });

    expect(res.verdict).toBe("no_obvious_mismatch");
    expect(res.officialUrl).toBe("https://sbi.bank.in");
    expect(res.limitations.toLowerCase()).toContain("does not guarantee");
    expect(JSON.stringify(res)).not.toMatch(/%\s*scam|100%\s*safe/i);
  });
});
