import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import "./globals.css";

const appName = process.env.NEXT_PUBLIC_APP_NAME?.trim() || "BrandGuard AI";

export const metadata: Metadata = {
  title: `${appName} — Check before you trust the page`,
  description:
    "Check whether a website link or screenshot is impersonating a trusted Indian bank, government service, courier, or store before sharing data or money.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 text-lg flex flex-col">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-3xl px-4 py-4 flex items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 font-bold text-slate-900 text-xl min-h-[44px] px-1 rounded-lg hover:text-blue-700 transition-colors"
            >
              <ShieldCheck
                className="h-7 w-7 text-blue-700 shrink-0"
                aria-hidden="true"
              />
              <span>{appName}</span>
            </Link>
            <nav aria-label="Primary navigation">
              <Link
                href="/privacy"
                className="inline-flex items-center min-h-[44px] px-3 py-2 text-base font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Privacy &amp; limits
              </Link>
            </nav>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-3xl px-4 py-8 sm:py-10">
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-3xl px-4 py-5 text-sm text-slate-600 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <p>
              {appName} checks links and screenshots in real time without
              storing your data.
            </p>
            <Link
              href="/privacy"
              className="font-medium text-blue-700 hover:underline self-start sm:self-auto"
            >
              How it works &amp; limitations
            </Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
