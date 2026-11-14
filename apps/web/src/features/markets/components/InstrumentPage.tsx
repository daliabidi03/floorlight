import { ViewTransition } from "react";
import { ArrowLeftRight } from "lucide-react";
import { Link, useParams } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { AssetScoreCard } from "@/features/predictions/components/AssetScoreCard";
import { MarketSignalsCard } from "@/features/predictions/components/MarketSignalsCard";
import { SentimentCard } from "@/features/predictions/components/SentimentCard";
import { PriceAlertCard } from "@/features/notifications/components/PriceAlertCard";
import { TrendPredictionCard } from "@/features/predictions/components/TrendPredictionCard";
import { BackLink } from "@/shared/ui/BackLink";
import type { AssetClass, InstrumentDetail } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { Tabs } from "@/shared/ui/Tabs";
import type { TabItem } from "@/shared/ui/Tabs";
import { TermLabel } from "@/shared/ui/TermLabel";
import { useUrlTab } from "@/shared/lib/use-url-tab";

import { useInstrumentSheet } from "../hooks/useInstrumentSheet";
import {
  ASSET_CLASS_GLOSSARY_CODES,
  ASSET_CLASS_LABELS,
  SESSION_STATE_GLOSSARY_CODES,
  SESSION_STATE_LABELS,
} from "../utils/labels";
import { instrumentTransitionName } from "../utils/view-transition";
import { WatchButton } from "./WatchButton";
import { InstrumentBarQuote } from "./InstrumentBarQuote";
import { InstrumentChartCard } from "./InstrumentChartCard";
import { InstrumentFundamentalsCard } from "./InstrumentFundamentalsCard";
import { InstrumentHistoryCard } from "./InstrumentHistoryCard";
import { OfficialLinksCard } from "./OfficialLinksCard";
import { NewsCard } from "./NewsCard";
import { NonTradableBadge } from "./NonTradableBadge";
import { InstrumentQuoteCard } from "./InstrumentQuoteCard";
import { InstrumentTermsCard } from "./InstrumentTermsCard";
import { SessionStateBadge } from "./SessionStateBadge";
import { TechnicalReadingsCard } from "./TechnicalReadingsCard";
import { TradingHoursCard } from "./TradingHoursCard";
import { PageHeader } from "@/shared/ui/PageHeader";
import { PagePurpose } from "@/shared/ui/PagePurpose";
import { InstrumentLogo } from "./InstrumentLogo";
import { LogoCreditCard } from "./LogoCreditCard";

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

const ALL_TABS = [
  "apercu",
  "graphique",
  "technique",
  "fondamentaux",
  "actualites",
  "prediction",
  "donnees",
  "liens",
] as const;
const TABS_WITHOUT_AI = ALL_TABS.filter((tab) => tab !== "prediction");

/** Les onglets de la fiche (EXT-23) : seul celui qui est ouvert se charge. */
function instrumentTabs(instrument: InstrumentDetail, canUseAi: boolean): TabItem[] {
  const { symbol, name, assetClass } = instrument;
  const predictionTab = {
    value: "prediction",
    label: "Prédiction IA",
    content: (
      <div className="flex flex-col gap-6">
        <TrendPredictionCard symbol={symbol} />
        <AssetScoreCard symbol={symbol} />
      </div>
    ),
  };
  return [
    {
      value: "apercu",
      label: "Aperçu",
      content: (
        <div className="flex flex-col gap-6">
          <InstrumentQuoteCard instrument={instrument} />
          <PriceAlertCard symbol={instrument.symbol} currency={instrument.currency} />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <InstrumentTermsCard instrument={instrument} />
            <TradingHoursCard market={instrument.market} />
          </div>
        </div>
      ),
    },
    {
      value: "graphique",
      label: "Graphique",
      content: <InstrumentChartCard instrument={instrument} />,
    },
    {
      value: "technique",
      label: "Technique",
      content: (
        <div className="flex flex-col gap-6">
          <TechnicalReadingsCard symbol={symbol} />
          {canUseAi && <MarketSignalsCard symbol={symbol} />}
        </div>
      ),
    },
    {
      value: "fondamentaux",
      label: "Fondamentaux",
      content: <InstrumentFundamentalsCard instrument={instrument} />,
    },
    {
      value: "actualites",
      label: canUseAi ? "Actualités et sentiment" : "Actualités",
      content: (
        <div className="flex flex-col gap-6">
          {canUseAi && <SentimentCard symbol={symbol} />}
          <NewsCard
            symbol={symbol}
            title={`Actualités : ${name}`}
            description={NEWS_DESCRIPTIONS[assetClass]}
          />
        </div>
      ),
    },
    ...(canUseAi ? [predictionTab] : []),
    {
      value: "donnees",
      label: "Données et provenance",
      content: (
        <div className="flex flex-col gap-6">
          <InstrumentHistoryCard instrument={instrument} />
          <LogoCreditCard instrument={instrument} />
        </div>
      ),
    },
    {
      value: "liens",
      label: "Liens officiels",
      content: <OfficialLinksCard instrument={instrument} />,
    },
  ];
}

/**
 * Fiche actif (UI-07, ANA-01, ANA-02, UI-06, IA-PRD-01, EXT-23) : l'identité de l'instrument, puis
 * une barre d'onglets collante. L'onglet est dans l'adresse ; l'inventaire de ce qui vit dans chacun
 * est tenu dans `docs/inventaires/fiche-instrument.md`.
 */
export function InstrumentPage() {
  const { symbol = "" } = useParams();
  const sheet = useInstrumentSheet(symbol);
  const { hasPermission } = useCurrentUser();
  const problem = sheet.error === null ? null : toProblem(sheet.error);
  const canUseAi = hasPermission(AI_PERMISSION);
  const [tab, selectTab] = useUrlTab(canUseAi ? ALL_TABS : TABS_WITHOUT_AI);

  return (
    <div className="flex flex-col gap-6">
      <BackLink to="/markets" label="Tous les marchés" />
      {/* Sans fiche (chargement, erreur), la page garde un en-tête : le symbole demandé (EXT-87) */}
      {sheet.instrument === null && <PageHeader title={symbol} isEntityTitle />}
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
          <header data-page-header="" className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <p className="flex flex-wrap items-center gap-x-1 text-sm text-text-muted">
                <TermLabel
                  label={ASSET_CLASS_LABELS[sheet.instrument.assetClass].singular}
                  code={ASSET_CLASS_GLOSSARY_CODES[sheet.instrument.assetClass]}
                />
                ·
                <TermLabel label={sheet.instrument.market.name} code="exchange" />
              </p>
              <h1 data-entity-title="" className="flex flex-wrap items-center gap-3 text-2xl">
                <InstrumentLogo
                  logoUrl={sheet.instrument.logoUrl}
                  name={sheet.instrument.name}
                  symbol={sheet.instrument.symbol}
                  size="header"
                />
                <ViewTransition name={instrumentTransitionName(sheet.instrument.symbol)}>
                  <span>{sheet.instrument.name}</span>
                </ViewTransition>
                <span className="font-numeric text-base text-text-muted">
                  {sheet.instrument.symbol}
                </span>
              </h1>
              <InstrumentBarQuote instrument={sheet.instrument} isLarge />
              <PagePurpose />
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
            <div className="flex flex-wrap items-start gap-2">
              <WatchButton symbol={sheet.instrument.symbol} />
              {sheet.instrument.isTradable && hasPermission("order:place") && (
                <ButtonLink
                  to={`/trade?symbol=${encodeURIComponent(sheet.instrument.symbol)}`}
                  icon={<ArrowLeftRight size={16} aria-hidden="true" />}
                >
                  Trader {sheet.instrument.symbol}
                </ButtonLink>
              )}
            </div>
          </header>
          <Tabs
            label="Parties de la fiche"
            value={tab}
            onValueChange={selectTab}
            stickyTopClassName="top-2"
            aside={<InstrumentBarQuote instrument={sheet.instrument} />}
            items={instrumentTabs(sheet.instrument, canUseAi)}
          />
        </>
      )}
    </div>
  );
}
