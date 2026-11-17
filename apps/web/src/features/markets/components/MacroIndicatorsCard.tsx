import type { MacroIndicatorKind, Zone } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useMacroIndicators } from "../hooks/useMacroIndicators";
import { MACRO_INDICATORS, macroTakeaway, sourceUpdates, ZONE_LABELS } from "../utils/macro";
import { MacroIndicatorCell } from "./MacroIndicatorCell";
import { SourcesLine } from "./SourcesLine";

const TABLE_CAPTION = "Derniers chiffres macroéconomiques par zone";

/**
 * Indicateurs macroéconomiques (UI-06) : taux directeur, inflation, chômage et croissance du PIB
 * des zones des devises cotées ; tendance, période publiée, sources et date de récupération.
 */
export function MacroIndicatorsCard({
  title = "Indicateurs macroéconomiques",
}: {
  /** Au tableau de bord, la question à laquelle la carte répond. */
  title?: string;
}) {
  const macro = useMacroIndicators();
  const timezone = usePreferencesStore((state) => state.timezone);
  const zones = [...new Set(macro.indicators.map((indicator) => indicator.zone))];
  const takeaway = macroTakeaway(macro.indicators);
  const updates = sourceUpdates(
    macro.indicators,
    Object.fromEntries(macro.sources.map((source) => [source.code, source.name])),
  );

  function indicatorOf(zone: Zone, kind: MacroIndicatorKind) {
    return macro.indicators.find((item) => item.zone === zone && item.kind === kind);
  }

  return (
    <Card
      title={title}
      description="Derniers chiffres publiés pour les zones des devises cotées, en pourcentage. Les taux directeurs de la Fed et de la BCT sont relevés chaque jour ; les autres chiffres sont publiés une fois par mois, par trimestre ou par an : ce ne sont pas des cotations en direct."
      actions={<DataBadge kind="official" />}
    >
      {macro.isLoading && macro.error === null && (
        <div aria-busy="true">
          <Skeleton className="h-64 w-full" />
        </div>
      )}
      {macro.error !== null && (
        <ErrorState
          title="Indicateurs macroéconomiques indisponibles"
          message={toProblem(macro.error).detail}
          correlationId={toProblem(macro.error).correlationId}
          onRetry={macro.retry}
        />
      )}
      {!macro.isLoading && macro.error === null && zones.length === 0 && (
        <EmptyState
          title="Aucun indicateur enregistré"
          description="Les chiffres apparaîtront après le prochain import des données macroéconomiques par l'administrateur."
        />
      )}
      {zones.length > 0 && (
        <>
          {/* « relative » : les textes réservés aux lecteurs d'écran (sr-only, en position
              absolue) restent dans la zone qui défile au lieu d'élargir la page */}
          <div
            role="region"
            aria-label={TABLE_CAPTION}
            tabIndex={0}
            className="relative overflow-x-auto rounded-card border border-border"
          >
            <table className="w-full min-w-[40rem] border-collapse text-sm">
              <caption className="sr-only">{TABLE_CAPTION}</caption>
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="border-b border-border bg-surface-2 px-4 py-2 text-left font-medium text-text-muted"
                  >
                    Zone
                  </th>
                  {MACRO_INDICATORS.map((choice) => (
                    <th
                      key={choice.kind}
                      scope="col"
                      className="border-b border-border bg-surface-2 px-4 py-2 text-right font-medium text-text-muted"
                    >
                      <span className="inline-flex items-center gap-1">
                        {choice.label}
                        <InfoBubble code={choice.glossaryCode} label={choice.label} />
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {zones.map((zone) => (
                  <tr key={zone} className="border-b border-border last:border-b-0">
                    <th scope="row" className="px-4 py-3 text-left align-top font-medium text-text">
                      {ZONE_LABELS[zone]}
                      <span className="block text-xs font-normal text-text-muted">
                        {macro.indicators.find((item) => item.zone === zone)?.currency}
                      </span>
                    </th>
                    {MACRO_INDICATORS.map((choice) => (
                      <MacroIndicatorCell
                        key={choice.kind}
                        indicator={indicatorOf(zone, choice.kind)}
                      />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {takeaway !== null && <TakeawayLine>{takeaway}</TakeawayLine>}
          {/* Les sources et leurs mises à jour derrière un volet : le tableau d'abord (EXT-134) */}
          <MoreDetails label="Sources et mises à jour">
            {updates.length > 0 && (
              <p className="text-xs text-text-muted">
                Mises à jour annoncées par les sources : {updates.join(" ; ")}.
              </p>
            )}
            <SourcesLine sources={macro.sources} timezone={timezone} />
          </MoreDetails>
        </>
      )}
    </Card>
  );
}
