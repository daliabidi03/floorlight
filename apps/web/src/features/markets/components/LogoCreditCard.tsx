import type { InstrumentDetail, LogoKind } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";

import { InstrumentLogo } from "./InstrumentLogo";

const KIND_LABELS: Record<LogoKind, string> = {
  COMPANY_LOGO: "Logo de la société",
  FLAG: "Drapeau du pays",
  COMMODITY: "Image de la matière première",
};

/**
 * D'où vient la petite image de l'instrument (EXT-65) : sa nature, sa licence, son auteur et sa
 * page sur Wikimedia Commons ; sans image, pourquoi un monogramme la remplace.
 */
export function LogoCreditCard({ instrument }: { instrument: InstrumentDetail }) {
  const credit = instrument.logo ?? null;
  return (
    <Card title="Son image" headingLevel={3}>
      <div className="flex items-start gap-4 text-sm">
        <InstrumentLogo
          logoUrl={instrument.logoUrl}
          name={instrument.name}
          symbol={instrument.symbol}
          size="header"
        />
        {credit === null ? (
          <p className="text-text-muted">
            Aucune image libre trouvée pour cet instrument : ses initiales la remplacent.
          </p>
        ) : (
          <p className="text-text-muted">
            {KIND_LABELS[credit.kind]}, {credit.licence}
            {credit.author === null ? "" : `, ${credit.author}`}.{" "}
            <a
              href={credit.sourcePage}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline underline-offset-4"
            >
              Sa page sur Wikimedia Commons
              <span className="sr-only"> (nouvel onglet)</span>
            </a>
          </p>
        )}
      </div>
    </Card>
  );
}
