import { randomUUID } from "node:crypto";
import { findTrustedBrandByName, isOfficialHostForDomain } from "./trusted-brands";
import type {
  AiExecutionStatus,
  AnalysisMode,
  AnalysisResponse,
  DomainAnalysisResult,
  GeminiScreenshotAnalysis,
  TrustedBrand,
  Verdict,
} from "./types";

const STANDARD_LIMITATIONS =
  "This check does not guarantee a site is safe. Never share an OTP, PIN, CVV, password, or install unknown apps.";

export interface ComputeVerdictInput {
  domainAnalysis: DomainAnalysisResult | null;
  geminiAnalysis: GeminiScreenshotAnalysis | null;
  aiStatus: AiExecutionStatus;
  hasUrl: boolean;
  hasImage: boolean;
}

function dedupeStrings(items: string[], maxCount: number): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of items) {
    const cleaned = raw.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= maxCount) break;
  }
  return result;
}

function formatRequestedActions(actions: string[]): string {
  const labels: Record<string, string> = {
    otp: "an OTP",
    credentials: "login details or passwords",
    card_details: "card details",
    payment: "an immediate payment",
    download: "an app download",
    phone_call: "you to call a phone number",
    other: "personal details",
  };
  const mapped = actions
    .map((a) => labels[a] ?? a)
    .filter((v, i, arr) => arr.indexOf(v) === i);
  if (mapped.length === 0) return "";
  if (mapped.length === 1) return mapped[0];
  return `${mapped.slice(0, -1).join(", ")} and ${mapped[mapped.length - 1]}`;
}

export function computeVerdict(input: ComputeVerdictInput): AnalysisResponse {
  const { domainAnalysis, geminiAnalysis, aiStatus, hasUrl, hasImage } = input;
  const requestId = randomUUID();

  let analysisMode: AnalysisMode = "rules_only";
  if (hasUrl && hasImage && aiStatus === "succeeded") {
    analysisMode = "url_and_image";
  } else if (hasImage && !hasUrl && aiStatus === "succeeded") {
    analysisMode = "image_only";
  } else if (hasUrl && (!hasImage || aiStatus !== "succeeded")) {
    analysisMode = aiStatus === "not_requested" ? "url_only" : "rules_only";
  } else if (hasImage && aiStatus !== "succeeded") {
    analysisMode = "rules_only";
  }

  // Identify claimed brand from Gemini (when confident) or URL signals
  const geminiBrandName =
    geminiAnalysis && geminiAnalysis.brandConfidence >= 0.45
      ? geminiAnalysis.claimedBrand
      : null;
  const geminiTrustedBrand = findTrustedBrandByName(geminiBrandName);

  const officialDomainBrand = domainAnalysis?.officialBrandMatch ?? null;
  const suspectedUrlBrand = domainAnalysis?.suspectedBrand ?? null;

  // Priority: Gemini-identified trusted brand > official domain match > suspected URL brand
  const matchedTrustedBrand: TrustedBrand | null =
    geminiTrustedBrand ?? officialDomainBrand ?? suspectedUrlBrand ?? null;

  const claimedBrandDisplay =
    matchedTrustedBrand?.displayName ?? geminiBrandName ?? null;

  const submittedHost = domainAnalysis?.hostname ?? null;

  // Check if Gemini's claimed brand conflicts with the submitted hostname
  let visualBrandDomainMismatch = false;
  if (submittedHost && geminiAnalysis && geminiAnalysis.brandConfidence >= 0.45) {
    if (geminiTrustedBrand) {
      const hostMatchesClaimedBrand = geminiTrustedBrand.officialDomains.some(
        (domain) => isOfficialHostForDomain(submittedHost, domain),
      );
      if (!hostMatchesClaimedBrand) {
        visualBrandDomainMismatch = true;
      }
    } else if (
      geminiAnalysis.claimedBrand &&
      geminiAnalysis.visualImpersonation &&
      !officialDomainBrand
    ) {
      visualBrandDomainMismatch = true;
    }
  }

  let score = 0;
  const highPriorityEvidence: string[] = [];
  const mediumPriorityEvidence: string[] = [];
  const supportingEvidence: string[] = [];

  if (visualBrandDomainMismatch) {
    score += 60;
    highPriorityEvidence.push(
      `The screenshot presents itself as ${claimedBrandDisplay}, but the website address (${submittedHost}) is not an official ${claimedBrandDisplay} domain.`,
    );
  }

  if (domainAnalysis?.valid) {
    for (const signal of domainAnalysis.signals) {
      switch (signal.code) {
        case "exact_official_domain":
        case "trusted_official_subdomain":
          if (!visualBrandDomainMismatch) {
            score -= 40;
            supportingEvidence.push(signal.message);
          }
          break;
        case "misleading_subdomain":
          score += 45;
          highPriorityEvidence.push(signal.message);
          break;
        case "brand_on_unrelated_domain":
          score += 45;
          highPriorityEvidence.push(signal.message);
          break;
        case "embedded_credentials":
          score += 25;
          highPriorityEvidence.push(signal.message);
          break;
        case "lookalike_domain":
          score += 30;
          highPriorityEvidence.push(signal.message);
          break;
        case "raw_ip":
          score += 25;
          highPriorityEvidence.push(signal.message);
          break;
        case "url_shortener":
          score += 35;
          mediumPriorityEvidence.push(signal.message);
          break;
        case "suspicious_path":
          score += domainAnalysis.suspiciousPathTerms.length >= 2 ? 20 : 15;
          mediumPriorityEvidence.push(signal.message);
          break;
        case "non_https":
          score += 10;
          mediumPriorityEvidence.push(signal.message);
          break;
      }
    }
  }

  if (geminiAnalysis) {
    const actions = geminiAnalysis.requestedActions;
    const hasSensitiveCredOrOtp =
      actions.includes("otp") ||
      actions.includes("credentials") ||
      actions.includes("card_details");
    const hasPayment = actions.includes("payment");
    const hasDownload =
      geminiAnalysis.suspiciousDownload || actions.includes("download");

    if (hasDownload) {
      score += 40;
      highPriorityEvidence.push(
        "The page asks you to download an app or file (such as an APK or remote-access tool).",
      );
    }

    if (hasSensitiveCredOrOtp) {
      score += 25;
      highPriorityEvidence.push(
        `The screenshot asks for sensitive details (${formatRequestedActions(
          actions.filter((a) =>
            ["otp", "credentials", "card_details"].includes(a),
          ),
        )}).`,
      );
    }

    if (hasPayment) {
      score += 25;
      mediumPriorityEvidence.push(
        "The page asks you to make an immediate payment.",
      );
    }

    if (geminiAnalysis.urgencyDetected) {
      score += 15;
      mediumPriorityEvidence.push(
        "The page uses urgent warnings or deadlines to rush you into acting quickly.",
      );
    }

    for (const item of geminiAnalysis.evidence) {
      mediumPriorityEvidence.push(item);
    }
  }

  // Determine base verdict from score
  let verdict: Verdict = "no_obvious_mismatch";
  if (score >= 60) {
    verdict = "danger";
  } else if (score >= 30) {
    verdict = "caution";
  }

  // Safety guardrails when evidence is incomplete or AI failed/unavailable
  const aiUnavailableOrFailed =
    hasImage && (aiStatus === "unavailable" || aiStatus === "failed");

  if (aiUnavailableOrFailed && verdict === "no_obvious_mismatch") {
    verdict = "caution";
    mediumPriorityEvidence.unshift(
      "Screenshot AI reading was unavailable for this check, so only website address rules could be verified.",
    );
  } else if (
    hasImage &&
    aiStatus === "succeeded" &&
    !hasUrl &&
    verdict === "no_obvious_mismatch"
  ) {
    // Screenshot-only without a URL can never confirm the hosting domain is genuine
    verdict = "caution";
    mediumPriorityEvidence.unshift(
      "No website address was provided, so BrandGuard cannot confirm whether the site belongs to a real organisation.",
    );
  } else if (
    !hasImage &&
    hasUrl &&
    domainAnalysis?.valid &&
    !domainAnalysis.officialBrandMatch &&
    verdict === "no_obvious_mismatch"
  ) {
    // URL-only for an unknown domain without screenshot evidence should warn with caution
    verdict = "caution";
    mediumPriorityEvidence.unshift(
      "This website address is not in our verified official list, and no screenshot was included to inspect what brand it shows.",
    );
  } else if (
    hasImage &&
    aiStatus === "succeeded" &&
    geminiAnalysis &&
    geminiAnalysis.brandConfidence > 0 &&
    geminiAnalysis.brandConfidence < 0.45 &&
    !domainAnalysis?.officialBrandMatch &&
    verdict === "no_obvious_mismatch"
  ) {
    verdict = "caution";
    mediumPriorityEvidence.unshift(
      "The brand shown in the screenshot could not be confirmed with high confidence.",
    );
  }

  // Build plain-English headline, summary, and actions
  let headline: string;
  let summary: string;
  let recommendedActions: string[];

  if (verdict === "danger") {
    headline = "Likely impersonation. Close this page.";
    if (visualBrandDomainMismatch && claimedBrandDisplay && submittedHost) {
      summary = `This page looks like ${claimedBrandDisplay}, but the website address (${submittedHost}) is not an official ${claimedBrandDisplay} domain.`;
    } else if (matchedTrustedBrand && submittedHost) {
      summary = `This link references ${matchedTrustedBrand.displayName}, but ${submittedHost} is not an official ${matchedTrustedBrand.displayName} address.`;
    } else if (!hasUrl && claimedBrandDisplay) {
      summary = `This screenshot claims to be ${claimedBrandDisplay} and shows high-risk scam requests. Do not proceed without verifying the official website.`;
    } else {
      summary =
        "This page shows strong signs of impersonation or a scam request. Do not enter personal details or pay.";
    }

    recommendedActions = [
      "Close the page right away without typing any OTP, password, or card details.",
      matchedTrustedBrand
        ? `Visit ${matchedTrustedBrand.displayName} only using the verified official link below.`
        : "Open the organisation's official app or type its trusted website address yourself.",
      "Do not download any APK or screen-sharing app suggested by this page.",
    ];
  } else if (verdict === "caution") {
    headline = "This page has suspicious signs. Do not enter information yet.";
    if (aiUnavailableOrFailed) {
      summary = hasUrl && submittedHost
        ? `Visual screenshot analysis was unavailable. Check ${submittedHost} carefully and do not share sensitive details unless you are certain it is genuine.`
        : "Visual screenshot analysis was unavailable, so this image could not be verified. Do not enter sensitive details.";
    } else if (domainAnalysis?.isShortener) {
      summary =
        "This is a shortened link that hides the real destination website. Check where it goes before entering any information.";
    } else if (!hasUrl && claimedBrandDisplay) {
      summary = `The screenshot appears to show ${claimedBrandDisplay}, but without the website address we cannot verify if the site is genuine.`;
    } else if (!hasUrl) {
      summary =
        "No website address was provided with this screenshot, so we cannot confirm whether it comes from an official site.";
    } else {
      summary =
        "Some details on this page or link could not be verified as official. Pause before sharing any personal or banking details.";
    }

    recommendedActions = [
      "Do not enter an OTP, password, PIN, or card details until you confirm the address.",
      matchedTrustedBrand
        ? `Go directly to the verified ${matchedTrustedBrand.displayName} website below instead.`
        : "Navigate to the organisation's official website or app independently.",
      "Check again with both the full website link and a screenshot if you only supplied one.",
    ];
  } else {
    headline = "No obvious brand and website mismatch found.";
    if (officialDomainBrand && submittedHost) {
      summary = `The address (${submittedHost}) belongs to an official ${officialDomainBrand.displayName} domain. Still confirm the exact address in your browser before entering details.`;
    } else {
      summary =
        "No obvious brand impersonation or high-risk scam requests were found in what you shared.";
    }

    recommendedActions = [
      "Still verify the exact address bar yourself before logging in or paying.",
      "Never share an OTP, ATM PIN, CVV, or password with anyone over a call or message.",
      "Close the page immediately if it suddenly asks you to install an unknown app.",
    ];
  }

  if (matchedTrustedBrand && verdict !== "no_obvious_mismatch") {
    supportingEvidence.push(matchedTrustedBrand.safetyFact);
  }

  const evidence = dedupeStrings(
    [
      ...highPriorityEvidence,
      ...mediumPriorityEvidence,
      ...supportingEvidence,
    ],
    3,
  );

  if (evidence.length === 0) {
    evidence.push(
      "No brand-mismatch or high-risk scam indicators were detected in this check.",
    );
  }

  return {
    verdict,
    headline,
    summary,
    claimedBrand: claimedBrandDisplay,
    submittedHost,
    officialDomains: matchedTrustedBrand
      ? [...matchedTrustedBrand.officialDomains]
      : [],
    officialUrl: matchedTrustedBrand ? matchedTrustedBrand.officialUrl : null,
    evidence,
    recommendedActions: recommendedActions.slice(0, 3),
    analysisMode,
    limitations: STANDARD_LIMITATIONS,
    requestId,
  };
}
