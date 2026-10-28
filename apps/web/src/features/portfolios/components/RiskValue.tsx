import type { ReactNode } from "react";

import type { GlossaryCode } from "@/shared/lib/glossary";
import { TermLabel } from "@/shared/ui/TermLabel";

interface RiskValueProps {
  label: string;
  glossaryCode: GlossaryCode;
  /** Valeur déjà formatée ; absente si l'indicateur est impossible à calculer. */
  value: string | null;
  detail?: ReactNode;
}

/** Une ligne d'indicateur secondaire : libellé et sa bulle, valeur, précision. */
export function RiskValue({ label, glossaryCode, value, detail }: RiskValueProps) {
  return (
    <div className="flex flex-col gap-1 border-t border-border py-3">
      <dt className="text-sm text-text-muted">
        <TermLabel label={label} code={glossaryCode} />
      </dt>
      <dd className="font-numeric text-text">
        {value ?? <span className="font-sans text-sm text-text-muted">non calculable</span>}
        {detail !== undefined && value !== null && (
          <span className="ml-2 font-sans text-sm text-text-muted">{detail}</span>
        )}
      </dd>
    </div>
  );
}
