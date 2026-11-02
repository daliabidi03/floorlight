import { Calculator } from "lucide-react";

import type { LessonBlockResponse } from "@/shared/lib/api/generated/core-api";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

/** Un bloc de leçon (ADR-023 D2) : texte affiché tel quel, jamais interprété comme du HTML. */
export function LessonBlockView({ block }: { block: LessonBlockResponse }) {
  switch (block.kind) {
    case "PARAGRAPH":
      return <p className="max-w-prose text-text">{block.text}</p>;
    case "BULLETS":
      return (
        <ul className="flex max-w-prose list-disc flex-col gap-1.5 pl-5 text-text">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case "EXAMPLE":
      return (
        <aside
          aria-label={`Exemple chiffré : ${block.text ?? ""}`}
          className="max-w-prose rounded-card border border-border bg-surface-2 p-4"
        >
          <p className="flex items-start gap-2 font-medium text-text">
            <Calculator size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-accent-text" />
            <span>Exemple chiffré : {block.text}</span>
          </p>
          <ol className="mt-2 flex list-decimal flex-col gap-1 pl-10 text-sm text-text">
            {block.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </aside>
      );
    case "KEY_POINT":
      return (
        <div className="max-w-prose">
          <TakeawayLine>{block.text}</TakeawayLine>
        </div>
      );
  }
}
