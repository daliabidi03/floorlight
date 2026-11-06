import { ExternalLink } from "lucide-react";

import type { InstrumentDetail, LinkKind } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";

import { linkCheckSentence } from "../utils/link-check";

const KIND_LABELS: Record<LinkKind, string> = {
  ISSUER: "Émetteur",
  CONTRACT: "Contrat",
  INDEX_PROVIDER: "Fournisseur de l'indice",
  CENTRAL_BANK: "Banque centrale",
  MARKET: "Place de cotation",
  HISTORY: "Historique",
};

/**
 * Liens officiels d'un instrument (ADR-035) : émetteur, contrat, fournisseur de l'indice, banques
 * centrales, place de cotation ; chacun avec sa dernière vérification. Il y en a toujours un ; quand
 * le site de l'émetteur manque, la carte dit pourquoi.
 */
export function OfficialLinksCard({
  instrument,
}: {
  instrument: Pick<InstrumentDetail, "name" | "officialLinks" | "linkNote">;
}) {
  const links = instrument.officialLinks.filter((link) => link.outcome !== "DEAD");
  return (
    <Card
      title="Liens officiels"
      description="Les pages officielles de l'émetteur, du contrat, de l'indice, des banques centrales et de la place. Chaque lien est vérifié automatiquement chaque semaine."
    >
      {instrument.linkNote !== null && (
        <p className="mb-3 text-sm text-text-muted">{instrument.linkNote}</p>
      )}
      {links.length === 0 ? (
        <EmptyState
          title="Tous les liens sont à revoir"
          description="La dernière vérification n'en a trouvé aucun en ligne : ils sont signalés à l'administrateur."
        />
      ) : (
        <ul aria-label={`Liens officiels : ${instrument.name}`} className="flex flex-col gap-3">
          {links.map((link) => (
            <li key={link.url} className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-text-muted">{KIND_LABELS[link.kind]}</span>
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
              <span className="text-xs text-text-muted">{linkCheckSentence(link)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
