import { CircleCheck, CircleX, TriangleAlert } from "lucide-react";

import { formatDateTime, formatPlainNumber } from "@/shared/i18n/format";
import type {
  SourceStatusResponse,
  SourceStatusResponseState,
} from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";

const STATES: Record<
  SourceStatusResponseState,
  { label: string; Icon: typeof CircleCheck; className: string }
> = {
  OK: { label: "Répond", Icon: CircleCheck, className: "text-gain-text" },
  DEGRADED: { label: "Dégradée", Icon: TriangleAlert, className: "text-warning-text" },
  SILENT: { label: "Muette", Icon: CircleX, className: "text-loss-text" },
};

/** « 985 vrais cours sur 990 instruments couverts » : ce que la source apporte vraiment (EXT-57). */
function coverageOf(source: SourceStatusResponse): string | null {
  if (source.instruments === null || source.realPrices === null) {
    return null;
  }
  const instruments = formatPlainNumber(source.instruments);
  const realPrices = formatPlainNumber(source.realPrices);
  const covered = source.instruments === 1 ? "instrument couvert" : "instruments couverts";
  const prices = source.realPrices === 1 ? "vrai cours" : "vrais cours";
  return `${realPrices} ${prices} sur ${instruments} ${covered}`;
}

/**
 * Les sources de données (ADM-12, EXT-57) : le fil des prix, chaque fournisseur de cotations
 * réelles (dernière réception, instruments couverts, vrais cours reçus), les actualités. L'état se
 * lit à l'icône et au mot, jamais à la seule couleur.
 */
export function SourceStatusList({ sources }: { sources: SourceStatusResponse[] }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  return (
    <Card
      title="Les sources de données répondent-elles ?"
      description="État publié par le fil des prix et la collecte des actualités"
      headingLevel={3}
    >
      <ul className="flex flex-col divide-y divide-border">
        {sources.map((source) => {
          const { label, Icon, className } = STATES[source.state];
          const coverage = coverageOf(source);
          return (
            <li key={source.code} className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-text">{source.name}</span>
                <span className={classNames("flex items-center gap-1 text-sm", className)}>
                  <Icon size={14} aria-hidden="true" />
                  {label}
                </span>
              </div>
              <p className="text-xs text-text-muted">
                {source.lastSuccessAt === null
                  ? "Aucune réponse connue."
                  : `Dernière réponse : ${formatDateTime(source.lastSuccessAt, timezone)}`}
              </p>
              {coverage !== null && <p className="text-sm text-text tabular-nums">{coverage}</p>}
              {source.detail !== null && <p className="text-sm text-text">{source.detail}</p>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
