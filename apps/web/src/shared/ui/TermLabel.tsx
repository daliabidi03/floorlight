import type { GlossaryCode } from "@/shared/lib/glossary";

import { InfoBubble } from "./InfoBubble";

interface TermLabelProps {
  label: string;
  /** Terme du glossaire central qui explique ce libellé. */
  code: GlossaryCode;
  /** Précision propre à cet écran, sous l'exemple du glossaire. */
  context?: string;
}

/** Libellé suivi de sa bulle « C'est quoi ? » (EXT-08) : en-têtes, termes des fiches. */
export function TermLabel({ label, code, context }: TermLabelProps) {
  return (
    <span className="inline-flex items-center gap-1">
      {label}
      <InfoBubble code={code} label={label} {...(context === undefined ? {} : { context })} />
    </span>
  );
}
