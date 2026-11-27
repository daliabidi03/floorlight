import { formatDateTime, formatNumber } from "@/shared/i18n/format";
import type { ExecutionHistoryItemResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useSurfaceClasses } from "@/shared/lib/surface";

const WAITING = "—";

function count(value: number | null): string {
  return value === null ? WAITING : formatNumber(String(value), 0);
}

/** Un chiffre de la bande : libellé, valeur, et sa portée, toujours visible (rien en bulle seule). */
function HistoryFigure({
  label,
  value,
  context,
}: {
  label: string;
  value: string;
  context: string;
}) {
  return (
    <div className="flex min-w-0 flex-col justify-center gap-0.5 px-3 py-2">
      <dt className="text-xs whitespace-nowrap text-text-muted">{label}</dt>
      <dd className="flex min-w-0 items-baseline gap-2">
        <span className="font-numeric text-lg leading-tight text-text">{value}</span>
        <span className="truncate text-xs text-text-muted">{context}</span>
      </dd>
    </div>
  );
}

/**
 * Les quatre chiffres de l'historique (EXT-229), avec les filtres de la page, et chaque case le
 * dit : nombre de transactions, achats, ventes, dernière exécution. Aucun montant n'est additionné :
 * chaque transaction est dans la devise de cotation de son instrument (ADR-101 D11). Une bande de
 * 56 px comme la vue d'ensemble des marchés (jury d'EXT-242 : le registre restait sous le pli).
 */
export function HistoryKpis({
  totalCount,
  buyCount,
  sellCount,
  latest,
  isFiltered,
  isLoading,
}: {
  totalCount: number;
  buyCount: number | null;
  sellCount: number | null;
  latest: ExecutionHistoryItemResponse | null;
  isFiltered: boolean;
  isLoading: boolean;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const surface = useSurfaceClasses();
  const scope = isFiltered ? "Avec vos filtres" : "Toute la période";
  return (
    <section aria-label="Chiffres de l'historique" className={classNames("rounded-card", surface)}>
      <dl className="grid grid-cols-2 divide-border xl:grid-cols-4 xl:divide-x">
        <HistoryFigure
          label="Transactions"
          value={isLoading ? WAITING : count(totalCount)}
          context={scope}
        />
        <HistoryFigure label="Achats" value={count(buyCount)} context={scope} />
        <HistoryFigure label="Ventes" value={count(sellCount)} context={scope} />
        <HistoryFigure
          label="Dernière exécution"
          value={latest === null ? WAITING : latest.symbol}
          context={latest === null ? scope : formatDateTime(latest.executedAt, timezone)}
        />
      </dl>
    </section>
  );
}
