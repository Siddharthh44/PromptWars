import { distance } from "fastest-levenshtein";
import { parse as parseTld } from "tldts";
import { MAX_URL_LENGTH } from "./schemas";
import {
  TRUSTED_BRANDS,
  isOfficialHostForDomain,
  matchOfficialBrandByHost,
} from "./trusted-brands";
import type { DomainAnalysisResult, DomainSignal, TrustedBrand } from "./types";

const KNOWN_SHORTENERS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "rb.gy",
  "is.gd",
  "cutt.ly",
  "shorturl.at",
  "ow.ly",
  "lnkd.in",
  "buff.ly",
  "rebrand.ly",
  "tiny.cc",
  "s.id",
  "v.gd",
]);

const SUSPICIOUS_PATH_TERMS = [
  "kyc",
  "verify",
  "blocked",
  "refund",
  "reward",
  "fastag",
  "login",
  "otp",
  "update",
  "claim",
  "annual-pass",
  "apk",
  "suspend",
  "pan-update",
  "netbanking",
];

const IPV4_REGEX = /^(?:\d{1,3}\.){3}\d{1,3}$/;

function isValidIpv4(hostname: string): boolean {
  if (!IPV4_REGEX.test(hostname)) return false;
  return hostname.split(".").every((part) => {
    const num = Number(part);
    return Number.isInteger(num) && num >= 0 && num <= 255;
  });
}

function isIpHostname(hostname: string): boolean {
  if (isValidIpv4(hostname)) return true;
  // IPv6 literals parsed by URL.hostname retain brackets or colons
  return hostname.includes(":");
}

function extractRegistrableDomain(hostname: string): string | null {
  if (!hostname || isIpHostname(hostname)) {
    return null;
  }

  const parsed = parseTld(hostname, { allowPrivateDomains: true });
  if (parsed.domain) {
    return parsed.domain;
  }

  // Fallback for reserved non-ICANN TLDs such as .example or .test
  const parts = hostname.split(".").filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  }
  return hostname;
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findBrandMentionInText(text: string): TrustedBrand | null {
  const lowered = text.toLowerCase();
  const normalized = normalizeToken(text);

  for (const brand of TRUSTED_BRANDS) {
    for (const domain of brand.officialDomains) {
      if (lowered.includes(domain)) {
        return brand;
      }
    }
    for (const alias of brand.aliases) {
      const aliasLower = alias.toLowerCase();
      const aliasNorm = normalizeToken(alias);
      if (aliasLower.length >= 3 && lowered.includes(aliasLower)) {
        return brand;
      }
      if (aliasNorm.length >= 4 && normalized.includes(aliasNorm)) {
        return brand;
      }
    }
  }
  return null;
}

function findLookalikeBrand(
  hostname: string,
  registrableDomain: string | null,
): { brand: TrustedBrand; targetDomain: string } | null {
  const hostNoTld = hostname.split(".")[0] ?? "";
  const regSld = registrableDomain ? registrableDomain.split(".")[0] ?? "" : "";
  const candidates = [hostname, registrableDomain ?? "", hostNoTld, regSld].filter(
    Boolean,
  );

  for (const brand of TRUSTED_BRANDS) {
    for (const officialDomain of brand.officialDomains) {
      if (isOfficialHostForDomain(hostname, officialDomain)) {
        continue;
      }

      const officialSld = officialDomain.split(".")[0] ?? "";

      // Check full domain similarity (catches e.g. sbi-bank.in vs sbi.bank.in, hdfcbnk.com vs hdfcbank.com)
      if (registrableDomain && officialDomain.length >= 7) {
        const distFull = distance(registrableDomain, officialDomain);
        if (distFull > 0 && distFull <= 2) {
          return { brand, targetDomain: officialDomain };
        }
      }

      // Check SLD / first-label similarity
      for (const candidate of [regSld, hostNoTld]) {
        if (!candidate) continue;
        if (officialSld.length <= 4) {
          // Strict for short names (e.g. sbi, nhai, npci) to avoid false positives on unrelated short words
          if (officialSld === "yes") continue;
          const dist = distance(candidate, officialSld);
          if (
            dist === 1 &&
            candidate.length >= 4 &&
            candidate[0] === officialSld[0]
          ) {
            return { brand, targetDomain: officialDomain };
          }
        } else {
          const dist = distance(candidate, officialSld);
          if (dist > 0 && dist <= 2) {
            return { brand, targetDomain: officialDomain };
          }
        }
      }

      // Also check if candidate has common substitution like 0->o, 1->i/l
      const deleet = candidates.map((c) =>
        c.replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e"),
      );
      for (const c of deleet) {
        if (
          officialSld.length >= 3 &&
          c === officialSld &&
          !isOfficialHostForDomain(hostname, officialDomain)
        ) {
          return { brand, targetDomain: officialDomain };
        }
      }
    }
  }

  return null;
}

function hasMisleadingOfficialSubdomain(
  hostname: string,
  registrableDomain: string | null,
): TrustedBrand | null {
  if (!registrableDomain) return null;
  const subdomainPart = hostname.slice(
    0,
    Math.max(0, hostname.length - registrableDomain.length),
  );
  if (!subdomainPart) return null;

  for (const brand of TRUSTED_BRANDS) {
    for (const domain of brand.officialDomains) {
      if (
        subdomainPart.includes(domain) ||
        subdomainPart.includes(domain.replace(/\./g, "-"))
      ) {
        return brand;
      }
    }
  }
  return null;
}

export function analyzeUrl(rawInput: string): DomainAnalysisResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      error: "Please enter a website address.",
      normalizedUrl: null,
      protocol: null,
      hostname: null,
      registrableDomain: null,
      hasEmbeddedCredentials: false,
      isRawIp: false,
      isShortener: false,
      officialBrandMatch: null,
      isExactOfficialDomain: false,
      isTrustedSubdomain: false,
      suspectedBrand: null,
      lookalikeTarget: null,
      suspiciousPathTerms: [],
      signals: [],
    };
  }

  if (trimmed.length > MAX_URL_LENGTH) {
    return {
      valid: false,
      error: `The website address is too long (maximum ${MAX_URL_LENGTH} characters).`,
      normalizedUrl: null,
      protocol: null,
      hostname: null,
      registrableDomain: null,
      hasEmbeddedCredentials: false,
      isRawIp: false,
      isShortener: false,
      officialBrandMatch: null,
      isExactOfficialDomain: false,
      isTrustedSubdomain: false,
      suspectedBrand: null,
      lookalikeTarget: null,
      suspiciousPathTerms: [],
      signals: [],
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      error:
        "That does not look like a valid website address because it contains spaces.",
      normalizedUrl: null,
      protocol: null,
      hostname: null,
      registrableDomain: null,
      hasEmbeddedCredentials: false,
      isRawIp: false,
      isShortener: false,
      officialBrandMatch: null,
      isExactOfficialDomain: false,
      isTrustedSubdomain: false,
      suspectedBrand: null,
      lookalikeTarget: null,
      suspiciousPathTerms: [],
      signals: [],
    };
  }

  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(trimmed);
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (scheme !== "http" && scheme !== "https") {
      return {
        valid: false,
        error: "Only standard http:// or https:// website addresses are supported.",
        normalizedUrl: null,
        protocol: null,
        hostname: null,
        registrableDomain: null,
        hasEmbeddedCredentials: false,
        isRawIp: false,
        isShortener: false,
        officialBrandMatch: null,
        isExactOfficialDomain: false,
        isTrustedSubdomain: false,
        suspectedBrand: null,
        lookalikeTarget: null,
        suspiciousPathTerms: [],
        signals: [],
      };
    }
  }

  const candidateUrl = schemeMatch ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidateUrl);
  } catch {
    return {
      valid: false,
      error: "Please enter a valid website address (for example, https://example.com).",
      normalizedUrl: null,
      protocol: null,
      hostname: null,
      registrableDomain: null,
      hasEmbeddedCredentials: false,
      isRawIp: false,
      isShortener: false,
      officialBrandMatch: null,
      isExactOfficialDomain: false,
      isTrustedSubdomain: false,
      suspectedBrand: null,
      lookalikeTarget: null,
      suspiciousPathTerms: [],
      signals: [],
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      valid: false,
      error: "Only standard http:// or https:// website addresses are supported.",
      normalizedUrl: null,
      protocol: null,
      hostname: null,
      registrableDomain: null,
      hasEmbeddedCredentials: false,
      isRawIp: false,
      isShortener: false,
      officialBrandMatch: null,
      isExactOfficialDomain: false,
      isTrustedSubdomain: false,
      suspectedBrand: null,
      lookalikeTarget: null,
      suspiciousPathTerms: [],
      signals: [],
    };
  }

  const hostname = parsed.hostname
    .toLowerCase()
    .replace(/\.+$/, "")
    .replace(/^\[|\]$/g, "");

  if (
    !hostname ||
    (!isIpHostname(hostname) && !hostname.includes("."))
  ) {
    return {
      valid: false,
      error: "The website address is missing a complete domain name.",
      normalizedUrl: null,
      protocol: null,
      hostname: null,
      registrableDomain: null,
      hasEmbeddedCredentials: false,
      isRawIp: false,
      isShortener: false,
      officialBrandMatch: null,
      isExactOfficialDomain: false,
      isTrustedSubdomain: false,
      suspectedBrand: null,
      lookalikeTarget: null,
      suspiciousPathTerms: [],
      signals: [],
    };
  }

  const hasEmbeddedCredentials = Boolean(parsed.username || parsed.password);
  const rawIp = isIpHostname(hostname);
  const registrableDomain = extractRegistrableDomain(hostname);
  const isShortener =
    KNOWN_SHORTENERS.has(hostname) ||
    (registrableDomain !== null && KNOWN_SHORTENERS.has(registrableDomain));

  const officialMatch = matchOfficialBrandByHost(hostname);
  const signals: DomainSignal[] = [];

  if (officialMatch.brand) {
    if (officialMatch.isExact) {
      signals.push({
        code: "exact_official_domain",
        severity: "positive",
        message: `The website address matches an official ${officialMatch.brand.displayName} domain (${hostname}).`,
        matchedBrandId: officialMatch.brand.id,
      });
    } else if (officialMatch.isSubdomain) {
      signals.push({
        code: "trusted_official_subdomain",
        severity: "positive",
        message: `The website address is a subdomain of an official ${officialMatch.brand.displayName} domain (${hostname}).`,
        matchedBrandId: officialMatch.brand.id,
      });
    }
  }

  if (hasEmbeddedCredentials) {
    signals.push({
      code: "embedded_credentials",
      severity: "high",
      message: `The link hides the real website (${hostname}) after an "@" symbol to look like another address.`,
    });
  }

  if (rawIp) {
    signals.push({
      code: "raw_ip",
      severity: "high",
      message: `The link uses a raw numeric IP address (${hostname}) instead of an official organisation name.`,
    });
  }

  if (isShortener) {
    signals.push({
      code: "url_shortener",
      severity: "medium",
      message: `This is a shortened link (${hostname}), which hides where the page actually goes.`,
    });
  }

  let suspectedBrand: TrustedBrand | null = null;
  let lookalikeTarget: string | null = null;

  if (!officialMatch.brand) {
    const misleadingSub = hasMisleadingOfficialSubdomain(
      hostname,
      registrableDomain,
    );
    if (misleadingSub) {
      suspectedBrand = misleadingSub;
      signals.push({
        code: "misleading_subdomain",
        severity: "high",
        message: `The address puts ${misleadingSub.displayName}'s name in front, but the real owner is ${registrableDomain ?? hostname}.`,
        matchedBrandId: misleadingSub.id,
      });
    }

    const combinedTextForBrand = `${parsed.username} ${hostname} ${parsed.pathname} ${parsed.search}`;
    const mentionedBrand = findBrandMentionInText(combinedTextForBrand);
    if (mentionedBrand) {
      suspectedBrand = suspectedBrand ?? mentionedBrand;
      signals.push({
        code: "brand_on_unrelated_domain",
        severity: "high",
        message: `The link mentions ${mentionedBrand.displayName}, but the website address (${hostname}) does not belong to ${mentionedBrand.displayName}.`,
        matchedBrandId: mentionedBrand.id,
      });
    }

    const lookalike = findLookalikeBrand(hostname, registrableDomain);
    if (lookalike) {
      suspectedBrand = suspectedBrand ?? lookalike.brand;
      lookalikeTarget = lookalike.targetDomain;
      signals.push({
        code: "lookalike_domain",
        severity: "high",
        message: `The website address (${hostname}) looks very similar to the official domain ${lookalike.targetDomain}.`,
        matchedBrandId: lookalike.brand.id,
      });
    }
  }

  const pathAndQuery = `${hostname}${parsed.pathname}${parsed.search}`.toLowerCase();
  const suspiciousPathTerms = officialMatch.brand
    ? []
    : SUSPICIOUS_PATH_TERMS.filter((term) => pathAndQuery.includes(term));

  if (suspiciousPathTerms.length > 0) {
    signals.push({
      code: "suspicious_path",
      severity: "medium",
      message: `The link includes common scam keywords (${suspiciousPathTerms.slice(0, 3).join(", ")}).`,
    });
  }

  if (parsed.protocol === "http:") {
    signals.push({
      code: "non_https",
      severity: "medium",
      message:
        "The link uses unencrypted HTTP instead of HTTPS.",
    });
  }

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    protocol: parsed.protocol,
    hostname,
    registrableDomain,
    hasEmbeddedCredentials,
    isRawIp: rawIp,
    isShortener,
    officialBrandMatch: officialMatch.brand,
    isExactOfficialDomain: officialMatch.isExact,
    isTrustedSubdomain: officialMatch.isSubdomain,
    suspectedBrand,
    lookalikeTarget,
    suspiciousPathTerms,
    signals,
  };
}
