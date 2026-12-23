import { useState } from "react";

import { verdictOf } from "@/features/predictions/utils/prediction-text";
import type { TrendModelResponse } from "@/shared/lib/api/generated/ai-service";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";
import { Modal } from "@/shared/ui/Modal";

import { useActivateModel } from "../hooks/useTrendModels";
import { TrendModelDetailModal } from "./TrendModelDetailModal";

/**
 * Les versions d'un instrument (ADM-07) : laquelle prédit, le modèle retenu et sa comparaison à la
 * référence, la nature des données. Une version en attente s'active après confirmation ; l'ancienne
 * reste gardée et peut être réactivée.
 */
export function TrendModelVersionsTable({
  models,
  caption,
}: {
  models: TrendModelResponse[];
  /** Le titre du tableau, lu par les lecteurs d'écran. */
  caption: string;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const [detailed, setDetailed] = useState<TrendModelResponse | null>(null);
  const [toActivate, setToActivate] = useState<TrendModelResponse | null>(null);
  const { activate, isActivating } = useActivateModel(() => {
    setToActivate(null);
  });
  return (
    <>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-border text-left text-text-muted">
              <th scope="col" className="py-2 font-medium">
                Instrument
              </th>
              <th scope="col" className="py-2 font-medium">
                Version
              </th>
              <th scope="col" className="py-2 font-medium">
                État
              </th>
              <th scope="col" className="py-2 font-medium">
                Modèle retenu
              </th>
              <th scope="col" className="py-2 font-medium">
                Comparaison
              </th>
              <th scope="col" className="py-2 font-medium">
                Entraînée le
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {models.map((model) => {
              const verdict = verdictOf(model);
              return (
                <tr key={model.id} className="border-b border-border last:border-0">
                  <td className="py-2 font-numeric">{model.symbol}</td>
                  <th scope="row" className="py-2 text-left font-numeric font-normal">
                    v{model.version}
                  </th>
                  <td className="py-2">
                    {model.isActive ? (
                      <span className="font-medium text-gain-text">Active</span>
                    ) : (
                      <span className="text-text-muted">En attente</span>
                    )}
                  </td>
                  <td className="py-2">
                    <span className="inline-flex flex-wrap items-center gap-2">
                      {model.chosenLabel}
                      {model.hasSyntheticDays && <DataBadge kind="synthetic" />}
                    </span>
                  </td>
                  <td
                    className={
                      verdict?.beats === true ? "py-2 text-gain-text" : "py-2 text-loss-text"
                    }
                  >
                    {verdict === null ? "—" : verdict.beats ? "Fait mieux" : "Ne fait pas mieux"}
                  </td>
                  <td className="py-2 text-text-muted">
                    {formatDateTime(model.trainedAt, timezone)}
                  </td>
                  <td className="py-2">
                    <span className="flex justify-end gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setDetailed(model);
                        }}
                      >
                        Détails <span className="sr-only">de la version {model.version}</span>
                      </Button>
                      {!model.isActive && (
                        <Button
                          size="sm"
                          onClick={() => {
                            setToActivate(model);
                          }}
                        >
                          Activer <span className="sr-only">la version {model.version}</span>
                        </Button>
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <TrendModelDetailModal
        model={detailed}
        onClose={() => {
          setDetailed(null);
        }}
      />
      <Modal
        open={toActivate !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setToActivate(null);
          }
        }}
        title={
          toActivate === null
            ? "Activer une version"
            : `Activer la version ${String(toActivate.version)} de ${toActivate.symbol} ?`
        }
        description="Elle fera toutes les prévisions de cet instrument ; la version active aujourd'hui reste gardée et pourra être réactivée. L'action est inscrite au journal d'audit."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setToActivate(null);
              }}
            >
              Annuler
            </Button>
            <Button
              disabled={isActivating}
              onClick={() => {
                if (toActivate !== null) {
                  activate(toActivate.id);
                }
              }}
            >
              {isActivating ? "Activation…" : "Activer"}
            </Button>
          </>
        }
      />
    </>
  );
}
