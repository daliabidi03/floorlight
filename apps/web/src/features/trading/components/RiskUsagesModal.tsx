import {
  LIMIT_KIND_LABELS,
  SEVERITY_LABELS,
  limitTargetLabel,
} from "@/features/portfolios/utils/limit-labels";
import { formatRate } from "@/shared/i18n/format";
import type { LimitUsageResponse } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";

/** Détail du feu de risque : chaque limite concernée, avant et après l'ordre (RSK-01). */
export function RiskUsagesModal({ usages }: { usages: LimitUsageResponse[] }) {
  return (
    <Modal
      title="Pourquoi ce feu ?"
      description="Chaque limite que l'ordre touche, en part de la valeur du portefeuille. L'utilisation est la part après l'ordre divisée par la limite : 100 % = limite atteinte."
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
                Seuil
              </th>
              <th scope="col" className="p-2 text-right font-medium">
                Avant → après
              </th>
              <th scope="col" className="p-2 text-right font-medium">
                Utilisation
              </th>
            </tr>
          </thead>
          <tbody>
            {usages.map((usage) => (
              <tr key={`${usage.kind}-${usage.subject ?? ""}`} className="border-t border-border">
                <th scope="row" className="p-2 text-left font-normal">
                  <span className="block">{LIMIT_KIND_LABELS[usage.kind]}</span>
                  <span className="block text-xs text-text-muted">
                    {limitTargetLabel(usage.kind, usage.subject)} ·{" "}
                    {SEVERITY_LABELS[usage.severity]}
                    {usage.isBlocking && " · bloque l'ordre"}
                  </span>
                </th>
                <td className="p-2 text-right font-numeric">{formatRate(usage.threshold, 0)}</td>
                <td className="p-2 text-right font-numeric whitespace-nowrap">
                  {formatRate(usage.before, 1)} → {formatRate(usage.after, 1)}
                </td>
                <td className="p-2 text-right font-numeric">{formatRate(usage.utilization, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
