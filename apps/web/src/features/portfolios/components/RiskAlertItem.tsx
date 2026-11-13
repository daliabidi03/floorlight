import { CircleCheck, OctagonAlert, TriangleAlert } from "lucide-react";
import { useId } from "react";

import { formatDateTime } from "@/shared/i18n/format";
import type { RiskAlertResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { Button } from "@/shared/ui/Button";

import { alertHeading, alertTimeline } from "../utils/risk-alert";

/** Couleur et icône : jamais la couleur seule, toujours un mot (docs/02). */
function lookOf(alert: RiskAlertResponse) {
  if (!alert.isOpen) {
    return { Icon: CircleCheck, border: "border-border", text: "text-gain-text" };
  }
  return alert.severity === "BLOCK"
    ? { Icon: OctagonAlert, border: "border-loss", text: "text-loss-text" }
    : { Icon: TriangleAlert, border: "border-warning", text: "text-warning-text" };
}

/** Une alerte de risque : la mesure face à la limite, quoi faire, et depuis quand (RSK-04). */
export function RiskAlertItem({
  alert,
  onAcknowledge,
  isAcknowledging,
}: {
  alert: RiskAlertResponse;
  onAcknowledge: () => void;
  isAcknowledging: boolean;
}) {
  const messageId = useId();
  const { Icon, border, text } = lookOf(alert);
  return (
    <li className={classNames("flex flex-col gap-2 rounded-card border bg-surface-1 p-4", border)}>
      <p className={classNames("flex items-center gap-2 font-semibold", text)}>
        <Icon size={18} aria-hidden="true" />
        {alertHeading(alert)}
      </p>
      <p id={messageId} className="text-sm text-text">
        {alert.message}
      </p>
      {alert.advice !== null && (
        // Le conseil est écrit par le serveur (core-api RiskAlertText) : un contenu (ADR-065 D4)
        <p data-audit-content="" className="text-sm text-text-muted">
          {alert.advice}
        </p>
      )}
      <p className="text-xs text-text-muted">{alertTimeline(alert)}</p>
      {alert.isOpen &&
        (alert.acknowledgedAt === null ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-fit"
            aria-describedby={messageId}
            disabled={isAcknowledging}
            onClick={onAcknowledge}
          >
            Marquer comme lue
          </Button>
        ) : (
          <p className="text-xs text-text-muted">Lue le {formatDateTime(alert.acknowledgedAt)}</p>
        ))}
    </li>
  );
}
