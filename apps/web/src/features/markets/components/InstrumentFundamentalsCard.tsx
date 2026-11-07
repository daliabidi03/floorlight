import type { AssetClass, InstrumentDetail } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { DataBadge, type DataKind } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useInstrumentFundamentals } from "../hooks/useInstrumentFundamentals";
import { BondFundamentals } from "./BondFundamentals";
import { CurveLabCard } from "./CurveLabCard";
import { CommodityFundamentals } from "./CommodityFundamentals";
import { CurrencyFundamentals } from "./CurrencyFundamentals";
import { EquityFundamentals } from "./EquityFundamentals";
import { SourcesLine } from "./SourcesLine";

const DESCRIPTIONS: Record<AssetClass, string> = {
  EQUITY:
    "Comptes du dernier exercice publié par la société, et ratios au cours du moment. Montants dans la devise des comptes.",
  FOREX:
    "Ce qui fait bouger une paire de devises à long terme : le taux directeur et l'inflation de chaque zone.",
  BOND: "Ce que rapporte l'obligation au prix du moment, et ce que les agences pensent de son émetteur.",
  COMMODITY:
    "Ce qui fait monter ou baisser le prix : l'offre, la demande, les stocks, et les publications à suivre.",
  INDEX: "Un indice n'a ni comptes ni coupon : il résume les actions qui le composent.",
};

const BADGES: Record<AssetClass, DataKind> = {
  EQUITY: "reported",
  FOREX: "official",
  BOND: "official",
  COMMODITY: "editorial",
  INDEX: "editorial",
};

const EMPTY_TITLES: Record<AssetClass, string> = {
  EQUITY: "Aucun compte annuel enregistré",
  FOREX: "Aucun indicateur enregistré",
  BOND: "Aucune donnée pour cette obligation",
  COMMODITY: "Aucun facteur enregistré",
  INDEX: "Pas d'analyse fondamentale pour un indice",
};

const IMPORT_PENDING =
  "Les chiffres apparaîtront après le prochain import des données par l'administrateur.";
const EMPTY_DESCRIPTIONS: Record<AssetClass, string> = {
  EQUITY:
    "Floorlight lit les comptes publiés à la SEC (rapports 10-K et 20-F) et au format européen ESEF ; ceux de cette société ne sont pas encore importés.",
  FOREX: IMPORT_PENDING,
  BOND: IMPORT_PENDING,
  COMMODITY: IMPORT_PENDING,
  INDEX:
    "Pour comprendre un indice, regardez les grandes entreprises qui le composent : chacune a sa fiche.",
};

/** Fiche fondamentale de la fiche actif (ANA-02) : sa section dépend de la classe d'actif. */
export function InstrumentFundamentalsCard({ instrument }: { instrument: InstrumentDetail }) {
  const { fundamentals, isLoading, error, retry } = useInstrumentFundamentals(instrument.symbol);
  const timezone = usePreferencesStore((state) => state.timezone);
  const assetClass = instrument.assetClass;
  const problem = error === null ? null : toProblem(error);
  const isEmpty =
    fundamentals !== null &&
    fundamentals.equity === null &&
    fundamentals.currencyPair === null &&
    fundamentals.bond === null &&
    fundamentals.commodity === null;
  return (
    <Card
      title="Analyse fondamentale"
      description={DESCRIPTIONS[assetClass]}
      actions={<DataBadge kind={BADGES[assetClass]} />}
    >
      {isLoading && problem === null && (
        <div aria-busy="true">
          <Skeleton className="h-64 w-full" />
        </div>
      )}
      {problem !== null && (
        <ErrorState
          title="Analyse fondamentale indisponible"
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {isEmpty && fundamentals.accountsUnavailableReason !== null && (
        <EmptyState
          title="Comptes annuels non disponibles"
          description={fundamentals.accountsUnavailableReason}
        />
      )}
      {isEmpty && fundamentals.accountsUnavailableReason === null && (
        <EmptyState title={EMPTY_TITLES[assetClass]} description={EMPTY_DESCRIPTIONS[assetClass]} />
      )}
      {fundamentals?.equity != null && (
        <EquityFundamentals
          name={instrument.name}
          equity={fundamentals.equity}
          timezone={timezone}
        />
      )}
      {fundamentals?.currencyPair != null && (
        <CurrencyFundamentals pair={fundamentals.currencyPair} />
      )}
      {fundamentals?.bond != null && instrument.bond !== null && (
        <div className="flex flex-col gap-6">
          <BondFundamentals terms={instrument.bond} bond={fundamentals.bond} timezone={timezone} />
          <CurveLabCard symbol={instrument.symbol} />
        </div>
      )}
      {fundamentals?.commodity != null && (
        <CommodityFundamentals
          commodity={fundamentals.commodity}
          name={instrument.name}
          timezone={timezone}
        />
      )}
      {fundamentals !== null && <SourcesLine sources={fundamentals.sources} timezone={timezone} />}
    </Card>
  );
}
