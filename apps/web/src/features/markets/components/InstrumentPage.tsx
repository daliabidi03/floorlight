import { ViewTransition } from "react";
import { ArrowLeft, ArrowLeftRight } from "lucide-react";
import { Link, useParams } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { AssetScoreCard } from "@/features/predictions/components/AssetScoreCard";
import { MarketSignalsCard } from "@/features/predictions/components/MarketSignalsCard";
import { SentimentCard } from "@/features/predictions/components/SentimentCard";
import { TrendPredictionCard } from "@/features/predictions/components/TrendPredictionCard";
import type { AssetClass } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useInstrumentSheet } from "../hooks/useInstrumentSheet";
import {
  ASSET_CLASS_GLOSSARY_CODES,
  ASSET_CLASS_LABELS,
  SESSION_STATE_GLOSSARY_CODES,
  SESSION_STATE_LABELS,
} from "../utils/labels";
import { instrumentTransitionName } from "../utils/view-transition";
import { InstrumentChartCard } from "./InstrumentChartCard";
import { InstrumentFundamentalsCard } from "./InstrumentFundamentalsCard";
import { InstrumentHistoryCard } from "./InstrumentHistoryCard";
import { OfficialLinksCard } from "./OfficialLinksCard";
import { NewsCard } from "./NewsCard";
import { NonTradableBadge } from "./NonTradableBadge";
import { InstrumentQuoteCard } from "./InstrumentQuoteCard";
import { InstrumentTermsCard } from "./InstrumentTermsCard";
import { SessionStateBadge } from "./SessionStateBadge";
import { TradingHoursCard } from "./TradingHoursCard";

const AI_PERMISSION = "ai:use";

/** D'où viennent les actualités de la fiche, selon la classe d'actif. */
const NEWS_DESCRIPTIONS: Record<AssetClass, string> = {
  EQUITY: "Titres de Yahoo Finance sur la société, et ceux des autres éditeurs qui la citent.",
  COMMODITY: "Titres de Yahoo Finance sur le contrat, et ceux des autres éditeurs qui le citent.",
  FOREX:
    "Titres sur la paire, communiqués des banques centrales de ses deux devises et, pour le dinar, l'actualité tunisienne.",
  BOND: "Communiqués de la banque centrale de sa devise : ses décisions font bouger les taux.",
  INDEX:
    "Titres sur l'indice et sur sa place ; pour le TUNINDEX, l'actualité économique tunisienne.",
};

/**
 * Fiche actif (UI-07, ANA-01, ANA-02, UI-06, IA-PRD-01) : identité de l'instrument, graphique,
 * tendance prévue par l'IA, analyse fondamentale et horaires de sa place.
 */
export function InstrumentPage() {
  const { symbol = "" } = useParams();
  const sheet = useInstrumentSheet(symbol);
  const { hasPermission } = useCurrentUser();
  const problem = sheet.error === null ? null : toProblem(sheet.error);

  return (
    <div className="flex flex-col gap-6">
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
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <p className="flex flex-wrap items-center gap-x-1 text-sm text-text-muted">
                <TermLabel
                  label={ASSET_CLASS_LABELS[sheet.instrument.assetClass].singular}
                  code={ASSET_CLASS_GLOSSARY_CODES[sheet.instrument.assetClass]}
                />
                ·
                <TermLabel label={sheet.instrument.market.name} code="exchange" />
              </p>
              <h1 className="flex flex-wrap items-baseline gap-3 text-2xl">
                <ViewTransition name={instrumentTransitionName(sheet.instrument.symbol)}>
                  <span>{sheet.instrument.name}</span>
                </ViewTransition>
                <span className="font-numeric text-base text-text-muted">
                  {sheet.instrument.symbol}
                </span>
              </h1>
              <span className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <SessionStateBadge state={sheet.instrument.market.sessionState} />
                  <InfoBubble
                    code={SESSION_STATE_GLOSSARY_CODES[sheet.instrument.market.sessionState]}
                    label={SESSION_STATE_LABELS[sheet.instrument.market.sessionState]}
                  />
                </span>
                {!sheet.instrument.isTradable && (
                  <span className="inline-flex items-center gap-1">
                    <NonTradableBadge />
                    <InfoBubble code="stock-index" label="Non négociable" />
                  </span>
                )}
              </span>
            </div>
            {sheet.instrument.isTradable && hasPermission("order:place") && (
              <ButtonLink
                to={`/trade?symbol=${encodeURIComponent(sheet.instrument.symbol)}`}
                icon={<ArrowLeftRight size={16} aria-hidden="true" />}
              >
                Trader {sheet.instrument.symbol}
              </ButtonLink>
            )}
          </header>
          <InstrumentQuoteCard instrument={sheet.instrument} />
          <InstrumentChartCard instrument={sheet.instrument} />
          {hasPermission(AI_PERMISSION) && (
            <>
              <TrendPredictionCard symbol={sheet.instrument.symbol} />
              <MarketSignalsCard symbol={sheet.instrument.symbol} />
              <AssetScoreCard symbol={sheet.instrument.symbol} />
              <SentimentCard symbol={sheet.instrument.symbol} />
            </>
          )}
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
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <OfficialLinksCard instrument={sheet.instrument} />
            <InstrumentHistoryCard instrument={sheet.instrument} />
          </div>
        </>
      )}
    </div>
  );
}
