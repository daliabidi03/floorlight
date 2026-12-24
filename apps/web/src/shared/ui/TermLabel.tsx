import type { ReactNode } from "react";

import type { GlossaryCode } from "@/shared/lib/glossary";

import { InfoBubble } from "./InfoBubble";

interface TermLabelProps {
  label: string;
  /** Terme du glossaire central qui explique ce libellé. */
  code: GlossaryCode;
  /** Précision propre à cet écran, sous l'exemple du glossaire. */
  context?: string;
  /** Ce qui s'affiche à la place du libellé seul (l'étiquette d'un champ, par exemple). */
  children?: ReactNode;
}

/**
 * Un libellé qui s'explique lui-même : souligné de pointillés, il ouvre sa bulle « C'est quoi ? »
 * (EXT-08) au clic. Le bouton couvre le mot : aucun ⓘ à côté, l'écran reste léger.
 */
export function TermLabel({ label, code, context, children }: TermLabelProps) {
  return (
    <span className="relative inline-block underline decoration-current/40 decoration-dotted decoration-1 underline-offset-4 hover:decoration-solid">
      {children ?? label}
      <InfoBubble
        code={code}
        label={label}
        isOverText
        {...(context === undefined ? {} : { context })}
      />
    </span>
  );
}
