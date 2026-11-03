import { ExternalLink } from "lucide-react";

import type {
  InstrumentDetail,
  LinkKind,
  OfficialLinkResponse,
} from "@/shared/lib/api/generated/market-engine";
import { formatDate } from "@/shared/i18n/format";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";

const KIND_LABELS: Record<LinkKind, string> = {
  ISSUER: "Émetteur",
  CONTRACT: "Contrat",
  INDEX_PROVIDER: "Fournisseur de l'indice",
  CENTRAL_BANK: "Banque centrale",
  MARKET: "Place de cotation",
};

/** Ce que dit la dernière vérification automatique du lien (hebdomadaire). */
function checkSentence(link: OfficialLinkResponse): string {
  if (link.checkedAt === null || link.outcome === null) {
    return "pas encore vérifié";
  }
  const day = formatDate(link.checkedAt);
  switch (link.outcome) {
    case "REACHABLE":
      return `vérifié le ${day}`;
    case "BOT_PROTECTED":
      return `le site refuse les robots : non vérifié automatiquement (essai du ${day})`;
    case "DEAD":
      return `page introuvable le ${day} : signalée`;
    case "UNREACHABLE":
      return `injoignable le ${day}`;
  }
}

/**
 * Liens officiels d'un instrument (étape 3e) : émetteur, contrat, fournisseur de l'indice,
 * banques centrales, place de cotation ; chacun avec le résultat de sa dernière vérification.
 */
export function OfficialLinksCard({
  instrument,
}: {
  instrument: Pick<InstrumentDetail, "name" | "officialLinks" | "noOfficialLinkReason">;
}) {
  const links = instrument.officialLinks.filter((link) => link.outcome !== "DEAD");
  return (
    <Card
      title="Liens officiels"
      description="Les pages officielles de l'émetteur, du contrat, de l'indice, des banques centrales et de la place. Chaque lien est vérifié automatiquement chaque semaine."
    >
      {links.length === 0 ? (
        <EmptyState
          title="Aucun lien officiel vérifié"
          description={
            instrument.noOfficialLinkReason ??
            "Aucune page officielle n'est encore enregistrée pour cet instrument."
          }
        />
      ) : (
        <ul aria-label={`Liens officiels : ${instrument.name}`} className="flex flex-col gap-3">
          {links.map((link) => (
            <li key={link.url} className="flex flex-col gap-0.5">
              <span className="text-xs font-medium tracking-wide text-text-muted uppercase">
                {KIND_LABELS[link.kind]}
              </span>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-accent-text underline"
              >
                {link.label}
                <ExternalLink size={14} aria-hidden="true" />
                <span className="sr-only"> (nouvel onglet)</span>
              </a>
              <span className="text-xs text-text-muted">{checkSentence(link)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
