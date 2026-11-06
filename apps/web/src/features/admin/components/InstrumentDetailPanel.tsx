import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { InstrumentHistoryCard } from "@/features/markets/components/InstrumentHistoryCard";
import { OfficialLinksCard } from "@/features/markets/components/OfficialLinksCard";
import { formatPrice } from "@/features/markets/utils/price-format";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { DataBadge } from "@/shared/ui/DataBadge";
import { SidePanel } from "@/shared/ui/SidePanel";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useManagedInstrument } from "../hooks/useManagedInstruments";
import { termsSummary } from "../utils/instrument-admin";
import { InstrumentEditModal } from "./InstrumentEditModal";
import { InstrumentStatusButton } from "./InstrumentStatusButton";

interface InstrumentDetailPanelProps {
  symbol: string | null;
  marketNames: Map<string, string>;
  onClose: () => void;
}

/**
 * Le détail d'un instrument dans un panneau latéral (ADM-02, ADR-035) : ses caractéristiques, son
 * prix de départ, ses liens officiels, son historique, et les actions (corriger ses textes, le
 * masquer, le réactiver), chacune inscrite au journal d'audit.
 */
export function InstrumentDetailPanel({
  symbol,
  marketNames,
  onClose,
}: InstrumentDetailPanelProps) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const instrument = useManagedInstrument(symbol);
  return (
    <SidePanel
      open={symbol !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      title={
        instrument === null ? (symbol ?? "Instrument") : `${instrument.name} (${instrument.symbol})`
      }
      {...(instrument === null
        ? {}
        : {
            description: `${ASSET_CLASS_LABELS[instrument.assetClass].singular} · ${
              instrument.isActive ? "actif" : "archivé"
            }`,
          })}
    >
      {instrument === null ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="flex flex-col gap-5">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-text-muted">Place</dt>
            <dd>
              {marketNames.get(instrument.marketCode) ?? instrument.marketCode} ·{" "}
              {instrument.currency}
            </dd>
            <dt className="text-text-muted">Caractéristiques</dt>
            <dd>{termsSummary(instrument)}</dd>
            <dt className="text-text-muted">Pas de cotation · quotité</dt>
            <dd className="font-numeric">
              {instrument.tickSize} · {instrument.lotSize}
            </dd>
            <dt className="text-text-muted">Prix de départ du mode Simulé</dt>
            <dd className="flex flex-wrap items-center gap-2 font-numeric">
              {formatPrice(instrument.referencePrice, instrument.tickSize)} {instrument.currency}
              <DataBadge kind="simulated" />
            </dd>
            <dt className="text-text-muted">Chez Yahoo</dt>
            <dd className="font-numeric">{instrument.historySymbol ?? "—"}</dd>
            <dt className="text-text-muted">Description</dt>
            <dd>{instrument.description}</dd>
            <dt className="text-text-muted">Modifié le</dt>
            <dd className="font-numeric">{formatDateTime(instrument.updatedAt, timezone)}</dd>
            <dt className="text-text-muted">Version</dt>
            <dd className="font-numeric">{instrument.version}</dd>
          </dl>
          <div className="flex flex-wrap gap-2">
            {instrument.isActive && <InstrumentEditModal instrument={instrument} />}
            <InstrumentStatusButton instrument={instrument} />
          </div>
          <OfficialLinksCard instrument={instrument} />
          <InstrumentHistoryCard instrument={instrument} />
        </div>
      )}
    </SidePanel>
  );
}
