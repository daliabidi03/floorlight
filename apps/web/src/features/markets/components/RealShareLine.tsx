import { formatRate } from "@/shared/i18n/format";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { Skeleton } from "@/shared/ui/Skeleton";

/** Ce qui compte comme « réel », en une phrase (règle d'or 19, ADR-034). */
const REAL_EXPLANATION =
  "Réelle : officielle (BCT), différée (Yahoo Finance, avec son heure) ou calculée sur une courbe de taux officielle. Les autres sont simulées, faute de source gratuite et autorisée : leur bulle ⓘ dit pourquoi.";

/**
 * En haut de la liste des instruments (EXT-60) : la part du catalogue entier dont la valeur
 * affichée est réelle, quel que soit le filtre, et un raccourci vers les instruments simulés.
 * La ligne garde sa hauteur pendant le chargement (aucun décalage, NFR-01).
 */
export function RealShareLine({
  realShare,
  isShowingSimulated,
  onShowSimulated,
}: {
  realShare: number | null;
  isShowingSimulated: boolean;
  onShowSimulated: () => void;
}) {
  return (
    <div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-muted">
      {realShare === null ? (
        <Skeleton isInline className="h-4 w-72" />
      ) : (
        <>
          {/* La bulle reste avec sa phrase quand la ligne passe à la ligne (390 px) */}
          <p className="flex items-center gap-1">
            <span>
              <span className="font-numeric font-semibold text-text">
                {formatRate(realShare, 1)}
              </span>{" "}
              de valeurs réelles
            </span>
            <InfoBubble code="data-mode" label="Valeurs réelles" context={REAL_EXPLANATION} />
          </p>
          {!isShowingSimulated && realShare < 1 && (
            <button
              type="button"
              onClick={onShowSimulated}
              className="font-medium text-accent-text underline underline-offset-2 hover:text-text"
            >
              Voir les instruments simulés
            </button>
          )}
        </>
      )}
    </div>
  );
}
