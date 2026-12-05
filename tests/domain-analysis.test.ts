import { describe, expect, it } from "vitest";
import { analyzeUrl } from "@/lib/domain-analysis";
import { MAX_URL_LENGTH } from "@/lib/schemas";

describe("analyzeUrl — official domain boundaries & normalization", () => {
  it("recognizes exact official SBI domain", () => {
    const res = analyzeUrl("https://sbi.bank.in");
    expect(res.valid).toBe(true);
    expect(res.hostname).toBe("sbi.bank.in");
    expect(res.officialBrandMatch?.id).toBe("sbi");
    expect(res.isExactOfficialDomain).toBe(true);
    expect(res.isTrustedSubdomain).toBe(false);
  });

  it("recognizes trusted official subdomain", () => {
    const res = analyzeUrl("https://login.sbi.bank.in/portal");
    expect(res.valid).toBe(true);
    expect(res.hostname).toBe("login.sbi.bank.in");
    expect(res.officialBrandMatch?.id).toBe("sbi");
    expect(res.isExactOfficialDomain).toBe(false);
    expect(res.isTrustedSubdomain).toBe(true);
  });

  it("recognizes official NHAI Rajmargyatra annual-pass URL without false path penalty", () => {
    const res = analyzeUrl("https://rajmargyatra.nhai.gov.in/annual-pass");
    expect(res.valid).toBe(true);
    expect(res.officialBrandMatch?.id).toBe("nhai");
    expect(res.isExactOfficialDomain).toBe(true);
    expect(res.suspiciousPathTerms).toEqual([]);
  });

  it("normalizes missing scheme, uppercase host, and trailing dot", () => {
    const res = analyzeUrl("  SBI.BANK.IN.  ");
    expect(res.valid).toBe(true);
    expect(res.hostname).toBe("sbi.bank.in");
    expect(res.protocol).toBe("https:");
    expect(res.officialBrandMatch?.id).toBe("sbi");
  });

  it("rejects deceptive suffix-spoofing host sbi.bank.in.evil.example", () => {
    const res = analyzeUrl("https://sbi.bank.in.evil.example");
    expect(res.valid).toBe(true);
    expect(res.hostname).toBe("sbi.bank.in.evil.example");
    expect(res.registrableDomain).toBe("evil.example");
    expect(res.officialBrandMatch).toBeNull();
    expect(res.suspectedBrand?.id).toBe("sbi");
    expect(res.signals.some((s) => s.code === "misleading_subdomain")).toBe(
      true,
    );
  });

  it("resolves embedded credentials sbi.co.in@evil.example to evil.example", () => {
    const res = analyzeUrl("https://sbi.co.in@evil.example/login");
    expect(res.valid).toBe(true);
    expect(res.hostname).toBe("evil.example");
    expect(res.hasEmbeddedCredentials).toBe(true);
    expect(res.officialBrandMatch).toBeNull();
    expect(res.suspectedBrand?.id).toBe("sbi");
    expect(res.signals.some((s) => s.code === "embedded_credentials")).toBe(
      true,
    );
  });

  it("flags lookalike domain sbi-bank.in as untrusted", () => {
    const res = analyzeUrl("https://sbi-bank.in");
    expect(res.valid).toBe(true);
    expect(res.officialBrandMatch).toBeNull();
    expect(res.signals.some((s) => s.code === "lookalike_domain")).toBe(true);
  });

  it("flags brand keyword on unrelated domain sbi-kyc-update.example", () => {
    const res = analyzeUrl("https://sbi-kyc-update.example/verify");
    expect(res.valid).toBe(true);
    expect(res.officialBrandMatch).toBeNull();
    expect(res.suspectedBrand?.id).toBe("sbi");
    expect(
      res.signals.some((s) => s.code === "brand_on_unrelated_domain"),
    ).toBe(true);
    expect(res.suspiciousPathTerms).toContain("kyc");
    expect(res.suspiciousPathTerms).toContain("verify");
  });

  it("flags raw IP address and suspicious path", () => {
    const res = analyzeUrl("https://192.0.2.10/sbi-login");
    expect(res.valid).toBe(true);
    expect(res.isRawIp).toBe(true);
    expect(res.officialBrandMatch).toBeNull();
    expect(res.signals.some((s) => s.code === "raw_ip")).toBe(true);
    expect(res.suspiciousPathTerms).toContain("login");
  });

  it("flags HTTP and suspicious path terms", () => {
    const res = analyzeUrl("http://example.com/verify-otp");
    expect(res.valid).toBe(true);
    expect(res.protocol).toBe("http:");
    expect(res.signals.some((s) => s.code === "non_https")).toBe(true);
    expect(res.suspiciousPathTerms).toContain("verify");
    expect(res.suspiciousPathTerms).toContain("otp");
  });

  it("flags known URL shorteners", () => {
    const res = analyzeUrl("https://bit.ly/3xDemoLink");
    expect(res.valid).toBe(true);
    expect(res.isShortener).toBe(true);
    expect(res.signals.some((s) => s.code === "url_shortener")).toBe(true);
  });

  it("recognizes verified .bank.in and .gov.in portals from expanded registry", () => {
    expect(analyzeUrl("https://hdfc.bank.in").officialBrandMatch?.id).toBe(
      "hdfc",
    );
    expect(analyzeUrl("https://axis.bank.in").officialBrandMatch?.id).toBe(
      "axis",
    );
    expect(
      analyzeUrl("https://myaadhaar.uidai.gov.in").officialBrandMatch?.id,
    ).toBe("uidai");
    expect(
      analyzeUrl("https://www.incometax.gov.in").officialBrandMatch?.id,
    ).toBe("incometax");
  });

  it("does not false-flag unrelated short domains like res.example", () => {
    const res = analyzeUrl("https://res.example/home");
    expect(res.valid).toBe(true);
    expect(res.suspectedBrand).toBeNull();
    expect(res.signals.some((s) => s.code === "lookalike_domain")).toBe(false);
  });
});

describe("analyzeUrl — invalid input handling", () => {
  it("rejects empty text", () => {
    expect(analyzeUrl("   ").valid).toBe(false);
  });

  it("rejects URLs with spaces", () => {
    expect(analyzeUrl("https://sbi bank.in").valid).toBe(false);
  });

  it("rejects non-HTTP(S) schemes like javascript: and data:", () => {
    expect(analyzeUrl("javascript:alert(1)").valid).toBe(false);
    expect(analyzeUrl("data:text/html,<h1>Hi</h1>").valid).toBe(false);
    expect(analyzeUrl("file:///etc/passwd").valid).toBe(false);
  });

  it("rejects single-label invalid hosts", () => {
    expect(analyzeUrl("not-a-domain").valid).toBe(false);
  });

  it("rejects URLs exceeding 2,048 characters", () => {
    const longUrl = `https://example.com/${"a".repeat(MAX_URL_LENGTH)}`;
    expect(analyzeUrl(longUrl).valid).toBe(false);
  });
});
