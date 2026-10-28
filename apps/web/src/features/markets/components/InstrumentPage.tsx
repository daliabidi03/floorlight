import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router";

import type { AssetClass } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useInstrumentSheet } from "../hooks/useInstrumentSheet";
import { ASSET_CLASS_LABELS } from "../utils/labels";
import { InstrumentChartCard } from "./InstrumentChartCard";
import { InstrumentFundamentalsCard } from "./InstrumentFundamentalsCard";
import { NewsCard } from "./NewsCard";
import { InstrumentQuoteCard } from "./InstrumentQuoteCard";
import { InstrumentTermsCard } from "./InstrumentTermsCard";
import { SessionStateBadge } from "./SessionStateBadge";
import { TradingHoursCard } from "./TradingHoursCard";

/** D'où viennent les actualités de la fiche, selon la classe d'actif. */
const NEWS_DESCRIPTIONS: Record<AssetClass, string> = {
  EQUITY: "Titres de Yahoo Finance sur la société.",
  COMMODITY: "Titres de Yahoo Finance sur le contrat.",
  FOREX:
    "Titres de Yahoo Finance sur la paire, et communiqués des banques centrales de ses deux devises.",
  BOND: "Communiqués de la banque centrale de sa devise : ses décisions font bouger les taux.",
};

/**
 * Fiche actif (UI-07, ANA-01, ANA-02, UI-06) : identité de l'instrument, graphique, analyse
 * fondamentale et horaires de sa place.
 */
export function InstrumentPage() {
  const { symbol = "" } = useParams();
  const sheet = useInstrumentSheet(symbol);
  const problem = sheet.error === null ? null : toProblem(sheet.error);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <Link
        to="/markets"
        className="inline-flex w-fit items-center gap-1 text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Tous les marchés
      </Link>
      {sheet.isLoading && (
        <div aria-busy="true" className="flex flex-col gap-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-48 w-full" />
        </div>
      )}
      {problem?.status === 404 && (
        <EmptyState
          title="Instrument introuvable"
          description={`${problem.detail} Choisissez-en un dans la liste des marchés.`}
          action={
            <Link to="/markets" className="font-medium text-accent-text underline">
              Voir les marchés
            </Link>
          }
        />
      )}
      {problem !== null && problem.status !== 404 && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={sheet.retry}
        />
      )}
      {sheet.instrument !== null && (
        <>
          <header className="flex flex-col gap-2">
            <p className="text-sm text-text-muted">
              {ASSET_CLASS_LABELS[sheet.instrument.assetClass].singular} ·{" "}
              {sheet.instrument.market.name}
            </p>
            <h1 className="flex flex-wrap items-baseline gap-3 text-2xl">
              {sheet.instrument.name}
              <span className="font-numeric text-base text-text-muted">
                {sheet.instrument.symbol}
              </span>
            </h1>
            <SessionStateBadge state={sheet.instrument.market.sessionState} />
          </header>
          <InstrumentQuoteCard instrument={sheet.instrument} />
          <InstrumentChartCard instrument={sheet.instrument} />
          <InstrumentFundamentalsCard instrument={sheet.instrument} />
          <NewsCard
            symbol={sheet.instrument.symbol}
            title={`Actualités : ${sheet.instrument.name}`}
            description={NEWS_DESCRIPTIONS[sheet.instrument.assetClass]}
          />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <InstrumentTermsCard instrument={sheet.instrument} />
            <TradingHoursCard market={sheet.instrument.market} />
          </div>
        </>
      )}
    </div>
  );
}
