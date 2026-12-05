import { CheckCircle2 } from "lucide-react";

interface EvidenceListProps {
  items: string[];
}

export function EvidenceList({ items }: EvidenceListProps) {
  const capped = items.slice(0, 3);
  if (capped.length === 0) return null;

  return (
    <section aria-labelledby="evidence-heading" className="space-y-3">
      <h3
        id="evidence-heading"
        className="text-base font-bold uppercase tracking-wide text-slate-700"
      >
        What we found
      </h3>
      <ul className="space-y-2.5">
        {capped.map((point, index) => (
          <li
            key={index}
            className="flex items-start gap-3 rounded-xl bg-white/90 border border-slate-200 p-3.5 text-base text-slate-900"
          >
            <CheckCircle2
              className="h-5 w-5 text-slate-600 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
