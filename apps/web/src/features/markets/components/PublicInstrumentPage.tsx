import { ArrowLeft, Lock } from "lucide-react";
import { Link, useParams } from "react-router";

import { toProblem } from "@/shared/lib/api/problem";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";
import { TermLabel } from "@/shared/ui/TermLabel";

import { usePublicInstrumentSheet } from "../hooks/usePublicInstrumentSheet";
import { chartTakeaway } from "../utils/chart-data";
import { ASSET_CLASS_GLOSSARY_CODES, ASSET_CLASS_LABELS } from "../utils/labels";
import { formatPrice } from "../utils/price-format";
import { changeRatioOf, QUOTE_SOURCE_BADGES } from "../utils/public-quote";
import { InstrumentTermsCard } from "./InstrumentTermsCard";
import { NewsArticleItem } from "./NewsArticleItem";
import { NonTradableBadge } from "./NonTradableBadge";
import { InstrumentHistoryCard } from "./InstrumentHistoryCard";
import { OfficialLinksCard } from "./OfficialLinksCard";
import { PriceChart } from "./PriceChart";
import { SessionStateBadge } from "./SessionStateBadge";
import { SourcesLine } from "./SourcesLine";
import { TradingHoursCard } from "./TradingHoursCard";

const VISIBLE_DAYS = 130;

/**
 * La fiche d'un instrument pour un visiteur (ADR-029 D2, D3) : son identité, son cours et son
 * graphique s'il est affichable (sinon, la raison et la connexion), ses caractéristiques, ses
 * horaires, ses liens officiels et ses derniers titres. Passer un ordre demande un compte.
 */
export function PublicInstrumentPage() {
  const { symbol = "" } = useParams();
  const sheet = usePublicInstrumentSheet(symbol);
  const timezone = usePreferencesStore((state) => state.timezone);
  const problem = sheet.error === null ? null : toProblem(sheet.error);
  const instrument = sheet.instrument;
  const loginPath = `/login?redirection=${encodeURIComponent(`/markets/${symbol}`)}`;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 md:px-6">
      <Link
        to="/markets"
        className="inline-flex w-fit items-center gap-1 text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Tous les marchés
      </Link>
      {sheet.isLoading && (
        // Tout l'écran est réservé : le pied de page n'apparaît pas pour être aussitôt repoussé
        <div aria-busy="true" className="flex min-h-dvh flex-col gap-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-64 w-full" />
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
      {instrument !== null && (
        <>
          <header className="flex flex-col gap-2">
            <p className="flex flex-wrap items-center gap-x-1 text-sm text-text-muted">
              <TermLabel
                label={ASSET_CLASS_LABELS[instrument.assetClass].singular}
                code={ASSET_CLASS_GLOSSARY_CODES[instrument.assetClass]}
              />
              ·
              <TermLabel label={instrument.market.name} code="exchange" />
            </p>
            <h1 className="flex flex-wrap items-baseline gap-3 text-3xl">
              <span>{instrument.name}</span>
              <span className="font-numeric text-base text-text-muted">{instrument.symbol}</span>
            </h1>
            <span className="flex flex-wrap items-center gap-3">
              <SessionStateBadge state={instrument.market.sessionState} />
              {!instrument.isTradable && <NonTradableBadge />}
            </span>
          </header>

          {instrument.quote !== null && !instrument.isQuoteReserved ? (
            <Card title="Dernier cours">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
                <span className="font-numeric text-3xl text-text">
                  {formatPrice(instrument.quote.price, instrument.tickSize)}{" "}
                  <span className="text-base text-text-muted">{instrument.currency}</span>
                </span>
                <ChangeValue
                  ratio={changeRatioOf(instrument.quote.price, instrument.quote.previousClose)}
                  className="text-lg"
                />
                <DataBadge kind={QUOTE_SOURCE_BADGES[instrument.quote.source]} />
              </div>
              <p className="mt-2 text-sm text-text-muted">
                Depuis la clôture de la veille, au{" "}
                {formatDateTime(instrument.quote.quotedAt, timezone)}.
              </p>
            </Card>
          ) : instrument.isQuoteReserved ? (
            <Card title="Dernier cours">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex max-w-2xl items-start gap-3 text-text">
                  <Lock size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-accent-text" />
                  <span>
                    Réservé aux inscrits.{" "}
                    <span className="text-text-muted">{instrument.reservedReason}</span>{" "}
                    <Link
                      to="/sources#cours-reserves"
                      className="text-accent-text underline underline-offset-4"
                    >
                      Pourquoi ?
                    </Link>
                  </span>
                </p>
                <span className="flex shrink-0 flex-wrap gap-2">
                  <ButtonLink to={loginPath} variant="secondary">
                    Se connecter
                  </ButtonLink>
                  <ButtonLink to="/register">Commencer gratuitement</ButtonLink>
                </span>
              </div>
            </Card>
          ) : null}

          {/* Une seule carte : le graphique remplace son squelette, sans la recréer */}
          {!instrument.isQuoteReserved &&
            (sheet.bars === null ? sheet.chartError === null : sheet.bars.length > 0) && (
              <Card title="Un an de séances" description="Clôture de chaque séance.">
                {sheet.bars === null ? (
                  <div aria-busy="true">
                    <Skeleton className="h-90 w-full" />
                  </div>
                ) : (
                  <>
                    <PriceChart
                      bars={sheet.bars}
                      chartType="line"
                      timeframe="D1"
                      tickSize={instrument.tickSize}
                      timezone={timezone}
                      visibleBars={VISIBLE_DAYS}
                      description={`Graphique en ligne du cours de ${instrument.name}, une séance par point, sur un an.`}
                    />
                    <TakeawayLine>
                      {chartTakeaway(
                        sheet.bars,
                        "D1",
                        timezone,
                        instrument.tickSize,
                        instrument.currency,
                      )}
                    </TakeawayLine>
                    <SourcesLine sources={sheet.chartSources} timezone={timezone} />
                  </>
                )}
              </Card>
            )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <InstrumentTermsCard instrument={instrument} />
            <TradingHoursCard market={instrument.market} />
          </div>

          {sheet.headlines !== null && sheet.headlines.articles.length > 0 && (
            <Card title={`Actualités : ${instrument.name}`}>
              <ul className="flex flex-col gap-4">
                {sheet.headlines.articles.map((article) => (
                  <NewsArticleItem key={article.link} article={article} timezone={timezone} />
                ))}
              </ul>
              <SourcesLine sources={sheet.headlines.sources} timezone={timezone} />
            </Card>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <OfficialLinksCard instrument={instrument} />
            <InstrumentHistoryCard instrument={instrument} />
          </div>

          {instrument.isTradable && (
            <p className="flex flex-wrap items-center gap-3 border-t border-border pt-6 text-text-muted">
              Passer un ordre sur {instrument.symbol} demande un compte gratuit, avec de l'argent
              virtuel.
              <ButtonLink to={loginPath} variant="secondary">
                Se connecter pour trader
              </ButtonLink>
            </p>
          )}
        </>
      )}
    </div>
  );
}
