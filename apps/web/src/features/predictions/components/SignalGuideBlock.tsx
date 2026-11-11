import { useId } from "react";

import type { SignalGuideResponse } from "@/shared/lib/api/generated/ai-service";
import { isGlossaryCode } from "@/shared/lib/glossary";
import { InfoBubble } from "@/shared/ui/InfoBubble";

import { thresholdText } from "../utils/ai-guide";

/** Un signal expliqué (EXT-73) : sa méthode, ses seuils, ce qu'il veut dire, sa norme, un exemple. */
export function SignalGuideBlock({ signal }: { signal: SignalGuideResponse }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <div className="flex items-center gap-1">
        <h3 id={titleId} className="font-medium text-text">
          {signal.title}
        </h3>
        {isGlossaryCode(signal.glossaryCode) && (
          <InfoBubble code={signal.glossaryCode} label={signal.title} />
        )}
      </div>
      <p className="text-sm text-text">{signal.method}</p>
      <ul aria-label={`Seuils : ${signal.title}`} className="flex flex-wrap gap-2">
        {signal.thresholds.map((threshold) => (
          <li
            key={threshold.label}
            className="flex flex-col rounded-field border border-border px-3 py-1.5 text-xs"
          >
            <span className="text-text-muted">{threshold.label}</span>
            <span className="font-numeric text-sm text-text">
              {thresholdText(threshold.value, threshold.unit)}
            </span>
          </li>
        ))}
      </ul>
      <dl className="flex flex-col gap-2 text-sm">
        {(
          [
            ["Ce qu'il veut dire", signal.meaning],
            ["Selon quelle norme", signal.standard],
            ["Exemple", signal.example],
          ] as const
        ).map(([label, text]) => (
          <div key={label} className="flex flex-col gap-0.5">
            <dt className="text-text-muted">{label}</dt>
            <dd className="text-text">{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
