import { CircleCheck, CircleX, TriangleAlert } from "lucide-react";

import { formatDateTime } from "@/shared/i18n/format";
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

/**
 * Les sources de données (ADM-12) : le fil des prix, chaque fournisseur de cotations réelles, les
 * actualités. L'état se lit à l'icône et au mot, jamais à la seule couleur.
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
              {source.detail !== null && <p className="text-sm text-text">{source.detail}</p>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
