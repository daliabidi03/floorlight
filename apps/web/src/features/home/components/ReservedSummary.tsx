import { Lock } from "lucide-react";
import { Link } from "react-router";

import { formatPlainNumber } from "@/shared/i18n/format";

/**
 * Les cours qu'un visiteur ne peut pas voir, résumés en une ligne (passe de design 3) : leur nombre
 * et la raison, au lieu d'une ligne vide chacun.
 */
export function ReservedSummary({ count, noun }: { count: number; noun: string }) {
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-text-muted">
      <Lock aria-hidden="true" className="size-3.5 shrink-0" />
      <span>
        <span className="font-numeric">{formatPlainNumber(count)}</span> {noun} réservés aux
        inscrits.
      </span>
      <Link to="/sources#cours-reserves" className="underline underline-offset-4 hover:text-text">
        Pourquoi ?
      </Link>
    </p>
  );
}
