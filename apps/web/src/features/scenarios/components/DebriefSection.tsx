import { RotateCcw } from "lucide-react";

import { type CurrencyCode, formatMoney, formatPercent, formatRate } from "@/shared/i18n/format";
import type { ScenarioRunResponse } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { KpiCard } from "@/shared/ui/KpiCard";
import { Notice } from "@/shared/ui/Notice";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { debriefTakeaway, liquidityText } from "../utils/scenario-text";

interface DebriefSectionProps {
  run: ScenarioRunResponse;
  debrief: NonNullable<ScenarioRunResponse["debrief"]>;
  onReplay: () => void;
  isReplaying: boolean;
}

/**
 * Le débriefing (ADR-025 D5) : l'objectif tenu ou non, les chiffres face à l'investisseur passif,
 * les phases enfin révélées avec le mouvement de chaque actif, et ce qu'il fallait retenir.
 */
export function DebriefSection({ run, debrief, onReplay, isReplaying }: DebriefSectionProps) {
  const currency = run.scenario.currency as CurrencyCode;
  const assets = run.scenario.assets;
  return (
    <section data-audit-content="" aria-labelledby="debriefing" className="flex flex-col gap-4">
      <h2 id="debriefing" className="text-xl font-semibold">
        Débriefing
      </h2>
      <Notice
        tone={debrief.isObjectiveMet ? "success" : "warning"}
        title={debrief.isObjectiveMet ? "Objectif tenu" : "Objectif manqué"}
      >
        {run.scenario.objective.text}
      </Notice>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Votre rendement" value={formatPercent(debrief.totalReturn)} />
        <KpiCard
          label="Votre perte maximale depuis le plus haut"
          glossaryCode="max-drawdown"
          value={formatRate(debrief.maxDrawdown, 1)}
        />
        <KpiCard label="Investisseur passif" value={formatPercent(debrief.referenceReturn)} />
        <KpiCard label="Valeur finale" value={formatMoney(debrief.finalValue, currency)} />
      </div>
      <Card title="Ce qui s'est passé" headingLevel={3}>
        {/* Un tableau qui défile sur téléphone se prend au clavier (axe, EXT-241 V-14) */}
        <div
          role="region"
          aria-label="Phases du scénario et mouvement de chaque actif"
          tabIndex={0}
          className="overflow-x-auto"
        >
          <table className="w-full min-w-[36rem] text-sm">
            <caption className="sr-only">Phases du scénario et mouvement de chaque actif</caption>
            <thead>
              <tr className="border-b border-border text-left text-text-muted">
                <th scope="col" className="px-3 py-2 font-medium">
                  Phase
                </th>
                {assets.map((asset) => (
                  <th key={asset.code} scope="col" className="px-3 py-2 text-right font-medium">
                    {asset.name}
                  </th>
                ))}
                <th scope="col" className="px-3 py-2 font-medium">
                  Liquidité
                </th>
              </tr>
            </thead>
            <tbody>
              {debrief.phases.map((phase) => (
                <tr key={phase.firstSession} className="border-b border-border align-top">
                  <th scope="row" className="px-3 py-2 text-left font-normal">
                    <span className="font-medium">{phase.title}</span>
                    <span className="block text-text-muted">
                      Séances {phase.firstSession} à {phase.lastSession}
                    </span>
                  </th>
                  {assets.map((asset) => (
                    <td key={asset.code} className="px-3 py-2 text-right font-numeric">
                      {formatPercent(phase.moves[asset.code] ?? 0)}
                    </td>
                  ))}
                  <td className="px-3 py-2">{liquidityText(phase.liquidityFactor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <TakeawayLine>{debriefTakeaway(debrief)}</TakeawayLine>
      </Card>
      <Card title="Ce qu'il fallait retenir" headingLevel={3}>
        <p className="text-sm">{debrief.lesson}</p>
        <p className="mt-2 text-sm text-text-muted">{run.scenario.inspiration}</p>
        <div className="mt-4">
          <Button
            variant="secondary"
            onClick={onReplay}
            disabled={isReplaying}
            icon={<RotateCcw size={16} aria-hidden="true" />}
          >
            Rejouer ce scénario
          </Button>
        </div>
      </Card>
    </section>
  );
}
