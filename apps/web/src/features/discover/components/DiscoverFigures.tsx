import { usePublicFigures } from "@/features/home/hooks/usePublicFacts";
import { catalogueProvenance } from "@/features/home/utils/provenance";
import { formatPlainNumber } from "@/shared/i18n/format";
import { FigureQuestion } from "@/shared/ui/FigureQuestion";

const NOT_KNOWN = "—";

/** Les chiffres de la plateforme, comptés par le serveur, chacun avec sa fiche de source au clic. */
export function DiscoverFigures() {
  const { figures } = usePublicFigures();
  const rows =
    figures === null
      ? [
          { label: "instruments suivis", value: NOT_KNOWN },
          { label: "places de cotation", value: NOT_KNOWN },
          { label: "institutions publiques citées", value: NOT_KNOWN },
        ]
      : [
          { label: "instruments suivis", value: formatPlainNumber(figures.instruments) },
          { label: "places de cotation", value: formatPlainNumber(figures.places) },
          {
            label: "institutions publiques citées",
            value: formatPlainNumber(figures.officialSources),
          },
        ];
  return (
    <dl className="grid grid-cols-1 gap-5 sm:grid-cols-3">
      {rows.map(({ label, value }) => (
        // En colonne inversée, `justify-end` range le chiffre en haut : les trois chiffres restent
        // sur une même ligne, même quand un libellé passe sur deux lignes
        <div key={label} className="flex flex-col-reverse justify-end gap-1">
          <dt className="text-text-muted">{label}</dt>
          <dd className="flex min-h-11 items-center gap-1">
            <span className="font-display text-3xl font-light lining-nums tabular-nums">
              {value}
            </span>
            {figures !== null && (
              <FigureQuestion
                provenance={catalogueProvenance(figures)}
                label={`${value} ${label}`}
              />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
