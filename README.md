# BrandGuard AI

**Check before you trust the page.**

BrandGuard AI is a stateless, zero-persistence Next.js 15 application designed to detect brand-impersonation phishing and social-engineering pages at the **Approach stage** of the scam lifecycle—before a user submits an OTP, password, card details, or funds.

Rather than attempting to certify arbitrary websites as globally safe, BrandGuard AI targets a high-signal adversarial pattern: **cross-modal brand-to-origin mismatch**, where a webpage visually impersonates a trusted Indian institution (bank, regulator, government portal, payment network, courier, or e-commerce platform) while operating on an unrelated or deceptive domain. Multimodal vision (`@google/genai`) extracts the semantic visual claim from a screenshot, while a deterministic lexical, Public Suffix List (`tldts`), and edit-distance (`fastest-levenshtein`) engine verifies domain ownership and computes a fail-safe risk verdict.

---

## System Architecture

```text
Client (React 19 + browser-image-compression)
  ├─ In-browser downscaling (≤1,600 px) & re-encoding (strips EXIF/GPS metadata)
  └─ POST /api/analyze (multipart/form-data: url?, image?)
        │
        ├─► Per-IP Fixed-Window Rate Limiter (lib/rate-limit.ts)
        ├─► Binary Magic-Byte Sniffing (lib/image-validation.ts)
        ├─► Deterministic URL & Domain-Boundary Engine (lib/domain-analysis.ts)
        │     ├─ WHATWG URL normalization & scheme allowlist (http/https only)
        │     ├─ eTLD+1 extraction via Public Suffix List (tldts)
        │     ├─ Strict host-boundary matching vs. TRUSTED_BRANDS (lib/trusted-brands.ts)
        │     └─ Spoofing heuristics: userinfo @-traps, raw IPv4/IPv6, shorteners,
        │        subdomain prefixing, Levenshtein + leetspeak lookalikes, path tokens
        │
        ├─► Prompt-Injection-Hardened Multimodal Vision (lib/gemini.ts)
        │     ├─ Server-side @google/genai (gemini-2.5-flash, temperature 0.1, 15s AbortController)
        │     ├─ Constrained JSON schema + Zod validation + 1x schema-repair retry
        │     └─ Graceful fail-safe degradation (unavailable / failed -> rules_only)
        │
        └─► Deterministic Risk Scoring & Guardrail Engine (lib/scoring.ts)
              ├─ Weighted signal aggregation -> discrete verdict (danger | caution | no_obvious_mismatch)
              ├─ Incomplete-evidence caution overrides (prevents false-safe results)
              └─ Zod-validated AnalysisResponse (analysisResponseSchema)
```

---

## Technical Deep Dive

### 1. Deterministic URL & Domain-Boundary Analysis (`lib/domain-analysis.ts`)
Submitted URLs are processed strictly as untrusted strings—the backend **never** performs DNS resolution, HTTP fetches, or headless-browser navigation against user inputs (eliminating SSRF exposure).
- **Canonicalization & Input Bounds:** Enforces `MAX_URL_LENGTH` (2,048 characters), rejects whitespace and non-`http:`/`https:` schemes (e.g., `javascript:`, `data:`, `file:`), normalizes missing schemes to `https://`, strips trailing dots, and rejects single-label hosts.
- **Public Suffix List (PSL) & Boundary Enforcement:** Uses `tldts` (`allowPrivateDomains: true`) with an explicit fallback for reserved non-ICANN TLDs (`.example`, `.test`) to isolate the registrable domain (eTLD+1). Official brand verification (`isOfficialHostForDomain`) requires exact hostname equality or a strict `.officialDomain` suffix boundary.
- **Adversarial URL Heuristics:**
  - **Userinfo `@` Credential Traps:** Flags `parsed.username` / `parsed.password` (e.g., `https://sbi.co.in@evil.example`) where browsers resolve the host after `@`.
  - **Deceptive Subdomain Prefixing:** Detects official brand domains or hyphenated equivalents embedded in subdomain labels of an unrelated eTLD+1 (e.g., `sbi.bank.in.evil.example`).
  - **Typosquatting & Character Substitution:** Computes Levenshtein edit distance (`fastest-levenshtein`) against official domains and second-level labels—applying stricter length-guarded matching for short brand tokens (`<= 4` chars) to avoid false positives—and runs leetspeak normalization (`0→o`, `1→i`, `3→e`).
  - **Infrastructure & Path Signals:** Flags raw IPv4/IPv6 host literals, 15 known URL shorteners (`bit.ly`, `tinyurl.com`, `t.co`, etc.), unencrypted `http:`, and high-risk path/query keywords (`kyc`, `verify`, `otp`, `apk`, `annual-pass`, etc.) only when the host is not an authenticated official brand domain.

### 2. Client Preprocessing & Binary Magic-Byte Validation (`components/check-form.tsx`, `lib/image-validation.ts`)
- **Client-Side Sanitization:** Before upload, `browser-image-compression` resizes screenshots to at most 1,600 px on the longest side (`maxSizeMB: 0.9`) and re-encodes them as PNG or JPEG, stripping EXIF and geolocation metadata locally in the browser.
- **Server-Side Signature Verification:** `POST /api/analyze` enforces a 2 MB (`MAX_IMAGE_BYTES`) ceiling and validates raw leading bytes (`detectImageMimeFromBytes`) rather than trusting filenames or `Content-Type` headers:
  - PNG (`89 50 4E 47 0D 0A 1A 0A`)
  - JPEG (`FF D8 FF`)
  - WebP (`RIFF` at bytes `0..3` and `WEBP` at bytes `8..11`)
- Disguised active payloads (such as `<svg>`, HTML, or PDF files renamed to `.png`) are rejected with HTTP `415 Unsupported Media Type`; oversized buffers return `413`; empty buffers return `400`.

### 3. Prompt-Injection-Hardened Multimodal Analysis (`lib/gemini.ts`)
- **Isolated Untrusted-Evidence Framing:** The Gemini `systemInstruction` explicitly treats all text rendered inside a screenshot as untrusted adversarial evidence rather than instructions, instructing the model to ignore embedded jailbreaks (e.g., instructions to mark a page safe, change roles, or alter formatting) and prohibiting facial identification of private individuals.
- **Constrained Decoding & Zod Validation:** Requests `application/json` constrained to a strict OpenAPI-style `Schema` (`claimedBrand`, `brandConfidence`, `pageType`, `requestedActions`, `visualImpersonation`, `urgencyDetected`, `suspiciousDownload`, `evidence`, `summary`) at `temperature: 0.1` and `maxOutputTokens: 600`, guarded by a 15,000 ms `AbortController` timeout.
- **Resilience & Retry:** Responses are stripped of optional markdown fences, parsed, and validated via `geminiScreenshotAnalysisSchema` (Zod). On schema mismatch, the server performs at most one corrective retry; if `GEMINI_API_KEY` is absent or the API errors/times out, execution degrades cleanly to `rules_only` mode without failing the request.

### 4. Deterministic Risk Scoring & Fail-Safe Guardrails (`lib/scoring.ts`)
Instead of delegating the final safety decision to an LLM or surfacing opaque "scam percentage" estimates, `computeVerdict` fuses deterministic URL signals and structured Gemini extractions through a transparent rule engine:
- **Cross-Modal Mismatch Detection:** When Gemini identifies a brand with `brandConfidence >= 0.45` (matching `TRUSTED_BRANDS` or flagging `visualImpersonation` on a non-official host) and the submitted hostname does not satisfy `isOfficialHostForDomain`, a `+60` mismatch penalty is applied.
- **Weighted Signal Aggregation:** Combines domain signals (`+45` misleading subdomain or brand-on-unrelated-domain, `+35` URL shortener, `+30` lookalike domain, `+25` embedded credentials or raw IP, `+15/+20` suspicious path tokens, `+10` non-HTTPS, `-40` verified official host without visual mismatch) with visual scam signals (`+40` APK/remote-access download prompt, `+25` OTP/credentials/card details, `+25` immediate payment, `+15` urgency/threats).
- **Discrete Thresholding & Fail-Safe Overrides:**
  - `score >= 60` → `danger` (*Likely impersonation. Close this page.*)
  - `score >= 30` → `caution` (*This page has suspicious signs. Do not enter information yet.*)
  - `score < 30` → `no_obvious_mismatch` (*No obvious brand and website mismatch found.*)
  - **No False-Safe Fallbacks:** Automatically upgrades `no_obvious_mismatch` to `caution` whenever an uploaded screenshot could not be inspected by AI (`unavailable`/`failed`), a screenshot was checked without a URL, a URL-only check targets a domain outside `TRUSTED_BRANDS`, or visual brand confidence is low (`< 0.45`) on an unverified host.
- **Capped Output Contract:** Prioritizes and deduplicates up to 3 plain-English evidence items and 3 recommended actions, attaches `officialUrl` strictly from `TRUSTED_BRANDS`, and validates the final payload with `analysisResponseSchema` before responding with `Cache-Control: no-store`.

---

## Security & Privacy Controls

| Control | Implementation |
|---|---|
| **No SSRF / Outbound Fetching** | Submitted URLs are parsed strictly as strings (`URL` + `tldts`); the server never connects to user-supplied origins. |
| **Zero Persistence** | No database, disk writes, or query-string URL parameters; responses set `Cache-Control: no-store`. |
| **Secret Isolation** | `GEMINI_API_KEY` and `GEMINI_MODEL` are read exclusively in server-side Node.js runtime code (`app/api/analyze/route.ts` / `lib/gemini.ts`). |
| **Safe Outbound Links** | User-submitted URLs and AI-generated strings are never rendered as `<a href>` links; official-site buttons source URLs solely from `lib/trusted-brands.ts` with `rel="noopener noreferrer"`. |
| **HTTP Security Headers** | Configured in `next.config.ts`: strict `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Permissions-Policy`. |
| **Rate Limiting** | In-memory fixed-window per-IP limiter (`lib/rate-limit.ts`: 20 requests / 10 minutes, `Retry-After` on HTTP `429`). Note: per-instance state in horizontally scaled serverless deployments. |

---

## Codebase Structure

```text
app/
  api/analyze/route.ts      # Node.js runtime POST handler, rate limiting, multipart parsing, orchestration
  layout.tsx                # Root layout, accessible navigation, footer
  page.tsx                  # Primary checker view
  privacy/page.tsx          # Privacy guarantees, limitations, and live TRUSTED_BRANDS directory
  globals.css               # Tailwind CSS v4 styles and high-contrast focus-visible rules
components/
  check-form.tsx            # Client state, browser-image-compression, live status steps, 4 synthetic sample triggers
  verdict-card.tsx          # Accessible verdict presentation, focus management, official-site CTA
  evidence-list.tsx         # Bounded (max 3) evidence list renderer
lib/
  domain-analysis.ts        # URL normalization, PSL extraction, boundary checks, Levenshtein & spoofing heuristics
  gemini.ts                 # @google/genai multimodal client, prompt-injection hardening, timeout & retry
  image-validation.ts       # Magic-byte header inspection (PNG/JPEG/WebP) and size validation
  rate-limit.ts             # Fixed-window in-memory per-IP rate limiter with bounded map cleanup
  schemas.ts                # Zod schemas and size/length constants
  scoring.ts                # Deterministic risk scoring, fail-safe caution overrides, response assembly
  trusted-brands.ts         # Curated 26-brand Indian registry & host/alias matching helpers
  types.ts                  # Shared TypeScript domain, AI, and API response contracts
public/examples/            # Synthetic sample screenshots (fake-sbi-kyc, fake-fastag-pass, fake-indiapost-fee)
tests/                      # Vitest unit & route-integration test suites (38 tests)
```

---

## Supported Brands (`lib/trusted-brands.ts`)

Curated against official directories including **RBI Banklinks**, **IDRBT `.bank.in`**, and **NIC IGOD `.gov.in`**:

| Organisation | Category | Verified Official Domains |
|---|---|---|
| State Bank of India | Bank | `sbi.bank.in`, `sbi.co.in`, `onlinesbi.sbi` |
| HDFC Bank | Bank | `hdfcbank.com`, `hdfc.bank.in` |
| ICICI Bank | Bank | `icicibank.com`, `icici.bank.in` |
| Axis Bank | Bank | `axisbank.com`, `axis.bank.in` |
| Kotak Mahindra Bank | Bank | `kotak.com`, `kotak.bank.in` |
| Punjab National Bank | Bank | `pnbindia.in`, `pnb.bank.in` |
| Bank of Baroda | Bank | `bankofbaroda.in`, `bankofbaroda.bank.in` |
| Canara Bank | Bank | `canarabank.com`, `canarabank.bank.in` |
| Union Bank of India | Bank | `unionbankofindia.bank.in`, `unionbankonline.bank.in`, `unionbankofindia.co.in` |
| IndusInd Bank | Bank | `indusind.com`, `indusind.bank.in` |
| IDFC FIRST Bank | Bank | `idfcfirstbank.com`, `idfcfirst.bank.in` |
| Yes Bank | Bank | `yesbank.in`, `yes.bank.in` |
| Reserve Bank of India | Central Bank / Regulator | `rbi.org.in` |
| NHAI / Rajmargyatra | Government / FASTag | `nhai.gov.in`, `rajmargyatra.nhai.gov.in` |
| India Post | Courier / Government | `indiapost.gov.in` |
| Income Tax Department | Government / Tax | `incometax.gov.in` |
| UIDAI (Aadhaar) | Government / Identity | `uidai.gov.in` |
| EPFO | Government / PF | `epfindia.gov.in` |
| IRCTC | Government / Railways | `irctc.co.in` |
| National Cyber Crime Portal | Government / Cyber Safety | `cybercrime.gov.in` |
| Sanchar Saathi (DoT) | Government / Telecom | `sancharsaathi.gov.in` |
| NPCI | Payments | `npci.org.in` |
| Paytm | Payments | `paytm.com` |
| PhonePe | Payments | `phonepe.com` |
| Amazon India | Shopping | `amazon.in` |
| Flipkart | Shopping | `flipkart.com` |

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure server-side credentials:
   ```bash
   cp .env.example .env.local
   ```
   - `GEMINI_API_KEY`: Optional for URL-only deterministic checks; required for live screenshot multimodal analysis.
   - `GEMINI_MODEL`: Defaults to `gemini-2.5-flash`.
   - `NEXT_PUBLIC_APP_NAME`: Optional public display name (defaults to `BrandGuard AI`).
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000`.

---

## Testing & Verification

Run the Vitest suite, TypeScript compiler check, linter, and production build:

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

The automated test suite (`38` tests across `4` files) covers:
- `tests/domain-analysis.test.ts` (18 tests): Exact/subdomain boundaries, missing scheme normalization, `sbi.bank.in.evil.example` subdomain spoofing, `sbi.co.in@evil.example` userinfo traps, Levenshtein lookalikes, URL shorteners, raw IPs, non-HTTPS, false-positive prevention on short hosts, and invalid inputs.
- `tests/image-validation.test.ts` (5 tests): PNG/JPEG/WebP magic-byte verification, empty buffer `400`, `> 2 MB` rejection (`413`), and spoofed SVG/PDF/HTML rejection (`415`).
- `tests/scoring.test.ts` (9 tests): Cross-modal brand mismatch escalation, fail-safe `caution` overrides on AI failure/unavailability or incomplete inputs, and prohibition of percentage-based safety claims.
- `tests/api-analyze.test.ts` (6 tests): End-to-end `POST /api/analyze` validation, magic-byte enforcement, official domain verification, and graceful `rules_only` degradation when `GEMINI_API_KEY` is unset.

---

## Vercel Deployment

1. Push the repository to a single branch (excluding `.env.local` and `node_modules`).
2. Import the repository in Vercel.
3. Configure environment variables in Vercel Project Settings:
   - `GEMINI_API_KEY` (required for live screenshot AI analysis)
   - `GEMINI_MODEL` (e.g., `gemini-2.5-flash`)
   - `NEXT_PUBLIC_APP_NAME` (optional, defaults to `BrandGuard AI`)
4. Deploy with the standard Next.js build command (`npm run build`).
