import { CheckForm } from "@/components/check-form";

export default function HomePage() {
  return (
    <div className="space-y-8">
      <section className="space-y-3 text-center sm:text-left">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
          Check before you trust the page.
        </h1>
        <p className="text-lg sm:text-xl text-slate-700 max-w-2xl">
          Paste the link or upload a screenshot. We will check whether the brand
          and website match before you share an OTP, password, or money.
        </p>
      </section>

      <CheckForm />
    </div>
  );
}
