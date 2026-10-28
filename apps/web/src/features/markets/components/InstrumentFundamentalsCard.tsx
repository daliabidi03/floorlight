import type { InstrumentDetail } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useInstrumentFundamentals } from "../hooks/useInstrumentFundamentals";
import { CurrencyFundamentals } from "./CurrencyFundamentals";
import { EquityFundamentals } from "./EquityFundamentals";
import { SourcesLine } from "./SourcesLine";

const DESCRIPTIONS = {
  EQUITY:
    "Comptes du dernier exercice publié par la société, et ratios au cours du moment. Montants dans la devise des comptes.",
  FOREX:
    "Ce qui fait bouger une paire de devises à long terme : le taux directeur et l'inflation de chaque zone.",
} as const;

/** Fiche fondamentale de la fiche actif (ANA-02) : sa section dépend de la classe d'actif. */
export function InstrumentFundamentalsCard({ instrument }: { instrument: InstrumentDetail }) {
  const { fundamentals, isLoading, error, retry } = useInstrumentFundamentals(instrument.symbol);
  const timezone = usePreferencesStore((state) => state.timezone);
  const isEquity = instrument.assetClass === "EQUITY";
  const problem = error === null ? null : toProblem(error);
  const isEmpty =
    fundamentals !== null && fundamentals.equity === null && fundamentals.currencyPair === null;
  return (
    <Card
      title="Analyse fondamentale"
      description={isEquity ? DESCRIPTIONS.EQUITY : DESCRIPTIONS.FOREX}
      actions={<DataBadge kind={isEquity ? "reported" : "official"} />}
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
      {isEmpty && (
        <EmptyState
          title={isEquity ? "Aucun compte annuel enregistré" : "Aucun indicateur enregistré"}
          description="Les chiffres apparaîtront après le prochain import des données par l'administrateur."
        />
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
      {fundamentals !== null && <SourcesLine sources={fundamentals.sources} timezone={timezone} />}
    </Card>
  );
}
