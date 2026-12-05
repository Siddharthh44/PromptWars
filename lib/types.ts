export type Verdict = "danger" | "caution" | "no_obvious_mismatch";

export type AnalysisMode =
  | "url_and_image"
  | "url_only"
  | "image_only"
  | "rules_only";

export type PageType =
  | "bank"
  | "government"
  | "courier"
  | "shopping"
  | "payment"
  | "advertisement"
  | "unknown";

export type RequestedAction =
  | "credentials"
  | "otp"
  | "payment"
  | "card_details"
  | "download"
  | "phone_call"
  | "other";

export interface TrustedBrand {
  id: string;
  displayName: string;
  aliases: string[];
  officialDomains: string[];
  officialUrl: string;
  category: string;
  safetyFact: string;
}

export interface DomainSignal {
  code:
    | "exact_official_domain"
    | "trusted_official_subdomain"
    | "brand_on_unrelated_domain"
    | "lookalike_domain"
    | "misleading_subdomain"
    | "embedded_credentials"
    | "raw_ip"
    | "url_shortener"
    | "suspicious_path"
    | "non_https";
  severity: "positive" | "medium" | "high";
  message: string;
  matchedBrandId?: string;
}

export interface DomainAnalysisResult {
  valid: boolean;
  error?: string;
  normalizedUrl: string | null;
  protocol: "http:" | "https:" | null;
  hostname: string | null;
  registrableDomain: string | null;
  hasEmbeddedCredentials: boolean;
  isRawIp: boolean;
  isShortener: boolean;
  officialBrandMatch: TrustedBrand | null;
  isExactOfficialDomain: boolean;
  isTrustedSubdomain: boolean;
  suspectedBrand: TrustedBrand | null;
  lookalikeTarget: string | null;
  suspiciousPathTerms: string[];
  signals: DomainSignal[];
}

export interface GeminiScreenshotAnalysis {
  claimedBrand: string | null;
  brandConfidence: number;
  pageType: PageType;
  requestedActions: RequestedAction[];
  visualImpersonation: boolean;
  urgencyDetected: boolean;
  suspiciousDownload: boolean;
  evidence: string[];
  summary: string;
}

export type AiExecutionStatus =
  | "not_requested"
  | "succeeded"
  | "unavailable"
  | "failed";

export interface AnalysisResponse {
  verdict: Verdict;
  headline: string;
  summary: string;
  claimedBrand: string | null;
  submittedHost: string | null;
  officialDomains: string[];
  officialUrl: string | null;
  evidence: string[];
  recommendedActions: string[];
  analysisMode: AnalysisMode;
  limitations: string;
  requestId: string;
}
