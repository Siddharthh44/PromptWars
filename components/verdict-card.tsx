"use client";

import { useEffect, useRef } from "react";
import {
  AlertTriangle,
  ExternalLink,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { EvidenceList } from "./evidence-list";
import type { AnalysisResponse } from "@/lib/types";

interface VerdictCardProps {
  result: AnalysisResponse;
  onReset: () => void;
}

export function VerdictCard({ result, onReset }: VerdictCardProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [result.requestId]);

  const verdictConfig = {
    danger: {
      badge: "DANGER — LIKELY SCAM OR IMPERSONATION",
      containerClass: "border-red-300 bg-red-50",
      badgeClass: "bg-red-700 text-white",
      headingClass: "text-red-950",
      Icon: ShieldAlert,
      iconClass: "text-red-700",
    },
    caution: {
      badge: "CAUTION — VERIFY BEFORE SHARING DATA",
      containerClass: "border-amber-300 bg-amber-50",
      badgeClass: "bg-amber-800 text-white",
      headingClass: "text-amber-950",
      Icon: AlertTriangle,
      iconClass: "text-amber-700",
    },
    no_obvious_mismatch: {
      badge: "NO OBVIOUS MISMATCH FOUND",
      containerClass: "border-emerald-300 bg-emerald-50",
      badgeClass: "bg-emerald-800 text-white",
      headingClass: "text-emerald-950",
      Icon: ShieldCheck,
      iconClass: "text-emerald-700",
    },
  }[result.verdict];

  const { Icon } = verdictConfig;

  return (
    <section
      aria-label="Check result"
      className={`rounded-2xl border-2 p-5 sm:p-7 shadow-sm space-y-6 ${verdictConfig.containerClass}`}
    >
      <div className="space-y-3">
        <div>
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-bold tracking-wide uppercase shadow-xs whitespace-normal text-left leading-snug max-w-full ${verdictConfig.badgeClass}`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{verdictConfig.badge}</span>
          </span>
        </div>

        <h2
          ref={headingRef}
          tabIndex={-1}
          className={`text-2xl sm:text-3xl font-extrabold leading-tight outline-none ${verdictConfig.headingClass}`}
        >
          {result.headline}
        </h2>

        <p className="text-lg text-slate-900 font-medium">{result.summary}</p>
      </div>

      {(result.claimedBrand || result.submittedHost) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {result.claimedBrand && (
            <div className="rounded-xl bg-white/90 border border-slate-200 p-3.5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Brand shown or mentioned
              </p>
              <p className="text-base font-bold text-slate-900 mt-0.5">
                {result.claimedBrand}
              </p>
            </div>
          )}
          {result.submittedHost && (
            <div className="rounded-xl bg-white/90 border border-slate-200 p-3.5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Website address checked
              </p>
              <p className="text-base font-mono font-bold text-slate-900 mt-0.5 break-all">
                {result.submittedHost}
              </p>
            </div>
          )}
        </div>
      )}

      <EvidenceList items={result.evidence} />

      {result.recommendedActions.length > 0 && (
        <section aria-labelledby="actions-heading" className="space-y-3">
          <h3
            id="actions-heading"
            className="text-base font-bold uppercase tracking-wide text-slate-700"
          >
            What to do next
          </h3>
          <ol className="space-y-2 list-decimal list-inside rounded-xl bg-white/90 border border-slate-200 p-4 text-base text-slate-900">
            {result.recommendedActions.slice(0, 3).map((step, index) => (
              <li key={index} className="leading-relaxed">
                {step}
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="flex flex-col sm:flex-row gap-3 pt-1">
        {result.officialUrl && result.claimedBrand && (
          <a
            href={result.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl bg-blue-700 text-white font-bold text-base hover:bg-blue-800 transition-colors text-center"
          >
            <span>Open the official {result.claimedBrand} website</span>
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
          </a>
        )}

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl bg-white border-2 border-slate-300 text-slate-900 font-bold text-base hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Check another page</span>
        </button>
      </div>

      <p className="text-sm text-slate-700 border-t border-slate-300/70 pt-4">
        <strong>Important reminder:</strong> {result.limitations}
      </p>
    </section>
  );
}
