import Link from "next/link";
import { ArrowLeft, Lock, ShieldAlert } from "lucide-react";
import { TRUSTED_BRANDS } from "@/lib/trusted-brands";

export default function PrivacyPage() {
  return (
    <div className="space-y-8">
      <Link
        href="/"
        className="inline-flex items-center gap-2 min-h-[44px] text-base font-semibold text-blue-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to checker</span>
      </Link>

      <section className="space-y-3">
        <h1 className="text-3xl font-extrabold text-slate-900">
          Privacy &amp; Limitations
        </h1>
        <p className="text-lg text-slate-700">
          BrandGuard AI is designed to help you spot brand-impersonation scams
          quickly without collecting or storing personal information.
        </p>
      </section>

      <section className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Lock className="h-5 w-5 text-blue-700 shrink-0" aria-hidden="true" />
          <h2 className="text-xl font-bold text-slate-900">
            What happens to your link and screenshot
          </h2>
        </div>
        <ul className="space-y-2.5 text-base text-slate-800 list-disc list-inside">
          <li>
            <strong>No server visits:</strong> BrandGuard AI only analyses the
            website address text you submit. It never fetches, opens, or follows
            redirects on that link from our servers.
          </li>
          <li>
            <strong>No storage:</strong> Submitted links, screenshots, and
            results are not saved to any database, log, or file.
          </li>
          <li>
            <strong>Image cleanup:</strong> Uploaded screenshots are resized in
            your browser to strip extra image metadata before being sent for
            analysis.
          </li>
          <li>
            <strong>Official links only:</strong> Any &ldquo;Open official
            website&rdquo; button comes strictly from our verified local list,
            never from the suspicious link or AI output.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <ShieldAlert
            className="h-5 w-5 text-amber-700 shrink-0"
            aria-hidden="true"
          />
          <h2 className="text-xl font-bold text-slate-900">
            Important limitations
          </h2>
        </div>
        <ul className="space-y-2.5 text-base text-slate-800 list-disc list-inside">
          <li>
            <strong>Not a safety guarantee:</strong> A &ldquo;No obvious
            mismatch&rdquo; result does not prove a website is safe. It only
            means no brand-domain mismatch or scam signals were found.
          </li>
          <li>
            <strong>Cannot block other sites:</strong> This web app cannot
            disable or block another website or inspect tabs open in your
            browser.
          </li>
          <li>
            <strong>Limited brand registry:</strong> Our verified list covers
            selected high-risk Indian organisations listed below. Other brands
            may return a caution verdict if their official domain is not listed.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <h2 className="text-xl font-bold text-slate-900">
          Supported verified brands
        </h2>
        <div className="divide-y divide-slate-200">
          {TRUSTED_BRANDS.map((brand) => (
            <div
              key={brand.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
            >
              <div>
                <p className="font-bold text-slate-900">{brand.displayName}</p>
                <p className="text-sm text-slate-600">{brand.category}</p>
              </div>
              <p className="text-sm font-mono text-slate-700">
                {brand.officialDomains.join(", ")}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
