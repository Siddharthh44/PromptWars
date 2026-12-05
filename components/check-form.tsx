"use client";

import { useEffect, useRef, useState } from "react";
import imageCompression from "browser-image-compression";
import {
  AlertCircle,
  Image as ImageIcon,
  Link2,
  Loader2,
  SearchCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { VerdictCard } from "./verdict-card";
import type { AnalysisResponse } from "@/lib/types";

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

interface SampleCase {
  id: string;
  label: string;
  description: string;
  url: string;
  imagePath?: string;
  imageName?: string;
}

const SAMPLE_CASES: SampleCase[] = [
  {
    id: "fake-sbi",
    label: "Fake SBI KYC page",
    description: "Link + sample screenshot",
    url: "https://sbi-kyc-update.example/verify-account",
    imagePath: "/examples/fake-sbi-kyc.png",
    imageName: "fake-sbi-kyc.png",
  },
  {
    id: "fake-fastag",
    label: "Fake FASTag pass",
    description: "Link + sample screenshot",
    url: "https://fastag-annualpass-nhai.example/annual-pass",
    imagePath: "/examples/fake-fastag-pass.png",
    imageName: "fake-fastag-pass.png",
  },
  {
    id: "fake-indiapost",
    label: "Fake India Post fee",
    description: "Sample screenshot only",
    url: "",
    imagePath: "/examples/fake-indiapost-fee.png",
    imageName: "fake-indiapost-fee.png",
  },
  {
    id: "official-sbi",
    label: "Official SBI website",
    description: "Official link only",
    url: "https://sbi.bank.in",
  },
];

const LOADING_STEPS = [
  "Checking the website address...",
  "Comparing it with official domains...",
  "Reading the screenshot for scam signals...",
];

export function CheckForm() {
  const [url, setUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStepIndex, setLoadingStepIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResponse | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!isLoading) {
      setLoadingStepIndex(0);
      return;
    }
    const timer = setInterval(() => {
      setLoadingStepIndex((prev) => (prev + 1) % LOADING_STEPS.length);
    }, 1100);
    return () => clearInterval(timer);
  }, [isLoading]);

  function clearImage() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function prepareImageFile(rawFile: File): Promise<File | null> {
    if (!ALLOWED_TYPES.has(rawFile.type)) {
      setError(
        "Please upload a PNG, JPEG, or WebP screenshot. PDF, SVG, and other files are not supported.",
      );
      return null;
    }

    setIsCompressing(true);
    setError(null);

    try {
      const targetType =
        rawFile.type === "image/png" ? "image/png" : "image/jpeg";
      const compressed = await imageCompression(rawFile, {
        maxSizeMB: 0.9,
        maxWidthOrHeight: 1600,
        useWebWorker: false,
        fileType: targetType,
      });

      const finalFile = new File([compressed], rawFile.name, {
        type: compressed.type || targetType,
      });

      if (finalFile.size > MAX_UPLOAD_BYTES) {
        setError(
          "The screenshot is still larger than 2 MB after resizing. Please crop or choose a smaller image.",
        );
        return null;
      }

      return finalFile;
    } catch {
      setError(
        "We could not prepare that screenshot for checking. Please try a different PNG, JPEG, or WebP image.",
      );
      return null;
    } finally {
      setIsCompressing(false);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setResult(null);
    const prepared = await prepareImageFile(file);
    if (!prepared) {
      clearImage();
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(prepared);
    setPreviewUrl(URL.createObjectURL(prepared));
  }

  async function runAnalysis(submittedUrl: string, submittedImage: File | null) {
    const trimmedUrl = submittedUrl.trim();
    if (!trimmedUrl && !submittedImage) {
      setError("Please paste a website link or upload a screenshot first.");
      return;
    }

    setError(null);
    setResult(null);
    setIsLoading(true);

    try {
      const formData = new FormData();
      if (trimmedUrl) {
        formData.append("url", trimmedUrl);
      }
      if (submittedImage) {
        formData.append("image", submittedImage, submittedImage.name);
      }

      const response = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as
        | AnalysisResponse
        | { error?: string }
        | null;

      if (!response.ok) {
        const message =
          payload && "error" in payload && payload.error
            ? payload.error
            : "Something went wrong while checking that page. Please try again.";
        setError(message);
        return;
      }

      if (payload && "verdict" in payload) {
        setResult(payload);
      } else {
        setError("Unexpected response from the checker. Please try again.");
      }
    } catch {
      setError(
        "Could not reach the checker service. Please check your connection and try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await runAnalysis(url, selectedFile);
  }

  async function handleSampleClick(sample: SampleCase) {
    setError(null);
    setResult(null);
    setUrl(sample.url);

    if (!sample.imagePath) {
      clearImage();
      await runAnalysis(sample.url, null);
      return;
    }

    setIsCompressing(true);
    try {
      const res = await fetch(sample.imagePath);
      if (!res.ok) {
        throw new Error("Could not load sample screenshot");
      }
      const blob = await res.blob();
      const rawSampleFile = new File(
        [blob],
        sample.imageName ?? "sample-screenshot.png",
        { type: blob.type || "image/png" },
      );

      setIsCompressing(false);
      const prepared = await prepareImageFile(rawSampleFile);
      if (!prepared) return;

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      setSelectedFile(prepared);
      setPreviewUrl(URL.createObjectURL(prepared));

      await runAnalysis(sample.url, prepared);
    } catch {
      setIsCompressing(false);
      setError("Could not load the sample screenshot. Please try again.");
    }
  }

  function handleReset() {
    setResult(null);
    setError(null);
    setUrl("");
    clearImage();
    setTimeout(() => {
      urlInputRef.current?.focus();
    }, 50);
  }

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 sm:p-7 space-y-6"
        noValidate
      >
        <div className="space-y-2">
          <label
            htmlFor="website-url"
            className="block text-base font-bold text-slate-900"
          >
            Website link (optional if uploading a screenshot)
          </label>
          <div className="relative">
            <Link2
              className="h-5 w-5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={urlInputRef}
              id="website-url"
              name="url"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              maxLength={2048}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Paste the link here, e.g. https://sbi-kyc-update.example"
              className="w-full min-h-[52px] pl-11 pr-4 py-3 rounded-xl border-2 border-slate-300 text-slate-900 text-base sm:text-lg placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
          </div>
          <p className="text-sm text-slate-600">
            We only inspect the address text. We never open or visit the link.
          </p>
        </div>

        <div className="space-y-2.5">
          <label
            htmlFor="screenshot-upload"
            className="block text-base font-bold text-slate-900"
          >
            Page screenshot (optional, PNG / JPEG / WebP up to 2 MB)
          </label>

          {!selectedFile ? (
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <label
                htmlFor="screenshot-upload"
                className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-5 py-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-800 font-semibold text-base hover:bg-slate-100 hover:border-slate-400 cursor-pointer transition-colors"
              >
                <Upload className="h-5 w-5 text-blue-700 shrink-0" aria-hidden="true" />
                <span>
                  {isCompressing ? "Preparing screenshot..." : "Upload a screenshot"}
                </span>
              </label>
              <span className="text-sm text-slate-600">
                Adding both link and screenshot gives the clearest check.
              </span>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt="Selected page screenshot preview"
                    className="h-14 w-14 rounded-lg object-cover border border-slate-300 shrink-0"
                  />
                ) : (
                  <ImageIcon
                    className="h-10 w-10 text-slate-500 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-600">
                    {Math.max(1, Math.round(selectedFile.size / 1024))} KB ready
                    for check
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={clearImage}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 py-2 rounded-lg text-sm font-semibold text-red-700 hover:bg-red-50 border border-transparent hover:border-red-200 cursor-pointer shrink-0"
                aria-label="Remove uploaded screenshot"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          )}

          <input
            ref={fileInputRef}
            id="screenshot-upload"
            name="image"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="sr-only"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 p-4 flex items-start gap-3 text-red-900 text-base"
          >
            <AlertCircle
              className="h-5 w-5 text-red-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading || isCompressing}
          className="w-full min-h-[54px] px-6 py-3.5 rounded-xl bg-blue-700 text-white font-bold text-lg hover:bg-blue-800 disabled:bg-blue-400 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2.5 cursor-pointer shadow-xs"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin shrink-0" aria-hidden="true" />
              <span>Checking this page...</span>
            </>
          ) : (
            <>
              <SearchCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Check this page</span>
            </>
          )}
        </button>

        <p className="text-sm text-slate-600 text-center">
          Your screenshot is analysed for this check and is not stored.
        </p>
      </form>

      <div
        aria-live="polite"
        className={isLoading ? "rounded-2xl border border-blue-200 bg-blue-50 p-5" : "sr-only"}
      >
        {isLoading && (
          <div className="flex items-center gap-3 text-blue-950 font-medium text-base">
            <Loader2
              className="h-5 w-5 animate-spin text-blue-700 shrink-0"
              aria-hidden="true"
            />
            <span>{LOADING_STEPS[loadingStepIndex]}</span>
          </div>
        )}
      </div>

      {result && <VerdictCard result={result} onReset={handleReset} />}

      <section
        aria-labelledby="samples-heading"
        className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-blue-700 shrink-0" aria-hidden="true" />
          <h2 id="samples-heading" className="text-lg font-bold text-slate-900">
            Try a one-click sample check
          </h2>
        </div>
        <p className="text-sm text-slate-600">
          Each sample runs through the live checker using synthetic test pages
          and screenshots — no real customer details are used.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SAMPLE_CASES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isLoading || isCompressing}
              onClick={() => handleSampleClick(sample)}
              className="min-h-[56px] text-left rounded-xl border-2 border-slate-200 bg-slate-50 px-4 py-3 hover:border-blue-600 hover:bg-blue-50/60 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <span className="block text-base font-bold text-slate-900">
                {sample.label}
              </span>
              <span className="block text-xs font-medium text-slate-600 mt-0.5">
                {sample.description}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
