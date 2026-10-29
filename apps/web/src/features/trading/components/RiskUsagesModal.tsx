import {
  LEVEL_LABELS,
  LIMIT_KIND_LABELS,
  limitTargetLabel,
  thresholdText,
} from "@/features/portfolios/utils/limit-labels";
import { formatRate } from "@/shared/i18n/format";
import type { LimitUsageResponse } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";

/** « Avertissement 40 % · Blocage 60 % », ou le seul seuil de la limite. */
function thresholdsCell(usage: LimitUsageResponse): string {
  return [
    usage.warningThreshold === null
      ? null
      : `Avertissement ${thresholdText(usage.warningThreshold)}`,
    usage.blockingThreshold === null ? null : `Blocage ${thresholdText(usage.blockingThreshold)}`,
  ]
    .filter((part) => part !== null)
    .join(" · ");
}

/** Détail du feu de risque : chaque limite concernée, ses seuils, avant et après l'ordre (RSK-01). */
export function RiskUsagesModal({ usages }: { usages: LimitUsageResponse[] }) {
  return (
    <Modal
      title="Pourquoi ce feu ?"
      description="Chaque limite que l'ordre touche, en part de la valeur du portefeuille. Le score vaut 60 au seuil d'avertissement (le feu passe à l'orange, l'ordre reste possible) et 100 au seuil de blocage (l'ordre qui alourdit la part est refusé)."
      trigger={
        <Button type="button" variant="secondary" size="sm">
          Pourquoi ?
        </Button>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Limites de risque touchées par l'ordre</caption>
          <thead>
            <tr className="text-left text-text-muted">
              <th scope="col" className="p-2 font-medium">
                Limite
              </th>
              <th scope="col" className="p-2 text-right font-medium">
                Seuils
              </th>
              <th scope="col" className="p-2 text-right font-medium">
                Avant → après
              </th>
              <th scope="col" className="p-2 text-right font-medium">
                Score
              </th>
            </tr>
          </thead>
          <tbody>
            {usages.map((usage) => (
              <tr key={`${usage.kind}-${usage.subject ?? ""}`} className="border-t border-border">
                <th scope="row" className="p-2 text-left font-normal">
                  <span className="block">{LIMIT_KIND_LABELS[usage.kind]}</span>
                  <span className="block text-xs text-text-muted">
                    {limitTargetLabel(usage.kind, usage.subject)} · {LEVEL_LABELS[usage.level]}
                    {usage.isBlocking && " · bloque l'ordre"}
                  </span>
                </th>
                <td className="p-2 text-right font-numeric">{thresholdsCell(usage)}</td>
                <td className="p-2 text-right font-numeric whitespace-nowrap">
                  {formatRate(usage.before, 1)} → {formatRate(usage.after, 1)}
                </td>
                <td className="p-2 text-right font-numeric">{String(usage.score)} sur 100</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
