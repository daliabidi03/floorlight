import { Database } from "lucide-react";
import { Link } from "react-router";

import { formatDate, formatPlainNumber } from "@/shared/i18n/format";
import type { InstrumentDetail } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { useSurfaceClasses } from "@/shared/lib/surface";

/**
 * « Données et provenance » en une bande, au bas de l'Aperçu (EXT-230) : d'où vient l'historique,
 * combien de séances, si les cours sont réels (et avec quel délai) ou simulés, et pourquoi. Lu dans
 * la fiche déjà chargée ; le détail est dans l'onglet.
 */
export function ProvenanceBand({ instrument }: { instrument: InstrumentDetail }) {
  const surface = useSurfaceClasses();
  const { history } = instrument;
  // L'origine du cours affiché est à côté du prix (barre collée) ; ici, ce que l'instrument permet
  const quotes =
    instrument.quoteProvider === null
      ? `Toujours simulé${instrument.simulatedReason == null ? "" : ` : ${instrument.simulatedReason}`}`
      : instrument.quoteDelayMinutes === null
        ? "Source réelle, délai non publié"
        : instrument.quoteDelayMinutes === 0
          ? "Source réelle, sans délai chez le fournisseur"
          : `Source réelle, différée de ${String(instrument.quoteDelayMinutes)} min`;
  return (
    <section
      aria-label="Données et provenance"
      className={classNames(
        "flex flex-wrap items-center gap-x-6 gap-y-2 rounded-card px-5 py-3 text-sm",
        surface,
      )}
    >
      <span className="inline-flex items-center gap-2 font-medium text-text">
        <Database size={16} aria-hidden="true" className="text-info-text" />
        Données et provenance
      </span>
      <span className="text-text-muted">{quotes}</span>
      {history === null ? (
        <span className="text-text-muted">Pas d'historique enregistré</span>
      ) : (
        <span className="text-text-muted">
          {history.sourceName} :{" "}
          <span className="font-numeric text-text">{formatPlainNumber(history.sessions)}</span>{" "}
          séances, du {formatDate(history.firstDay)} au {formatDate(history.lastDay)}
        </span>
      )}
      <Link
        to={{ search: "?onglet=donnees" }}
        className="ml-auto font-medium text-accent-text underline-offset-4 hover:underline"
      >
        Voir l'onglet
        <span className="sr-only"> Données et provenance</span>
      </Link>
    </section>
  );
}
