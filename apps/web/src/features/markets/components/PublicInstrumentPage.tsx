import { Link, useParams } from "react-router";

import { BackLink } from "@/shared/ui/BackLink";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useUrlTab } from "@/shared/lib/use-url-tab";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Tabs } from "@/shared/ui/Tabs";
import { TermLabel } from "@/shared/ui/TermLabel";

import { usePublicInstrumentSheet } from "../hooks/usePublicInstrumentSheet";
import { ASSET_CLASS_GLOSSARY_CODES, ASSET_CLASS_LABELS } from "../utils/labels";
import { InstrumentTermsCard } from "./InstrumentTermsCard";
import { NewsArticleItem } from "./NewsArticleItem";
import { NonTradableBadge } from "./NonTradableBadge";
import { InstrumentHistoryCard } from "./InstrumentHistoryCard";
import { OfficialLinksCard } from "./OfficialLinksCard";
import { PublicInstrumentOverview } from "./PublicInstrumentOverview";
import { SessionStateBadge } from "./SessionStateBadge";
import { SourcesLine } from "./SourcesLine";
import { TradingHoursCard } from "./TradingHoursCard";
import { PageHeader } from "@/shared/ui/PageHeader";
import { InstrumentLogo } from "./InstrumentLogo";

const TABS = ["apercu", "actualites", "donnees", "liens"] as const;

/**
 * La fiche d'un instrument pour un visiteur (ADR-029 D2, D3, EXT-23) : son identité, puis ses
 * onglets : son cours et son graphique s'il est affichable, ses derniers titres, ses
 * caractéristiques et horaires, ses liens officiels. Passer un ordre demande un compte.
 */
export function PublicInstrumentPage() {
  const { symbol = "" } = useParams();
  const [tab, selectTab] = useUrlTab(TABS);
  const sheet = usePublicInstrumentSheet(symbol, {
    hasChart: tab === "apercu",
    hasNews: tab === "actualites",
  });
  const timezone = usePreferencesStore((state) => state.timezone);
  const problem = sheet.error === null ? null : toProblem(sheet.error);
  const instrument = sheet.instrument;
  const loginPath = `/login?redirection=${encodeURIComponent(`/markets/${symbol}`)}`;

  return (
    <div className="public-frame flex min-h-dvh flex-col gap-6 py-10">
      <BackLink to="/markets" label="Tous les marchés" />
      {/* L'en-tête reste là pendant le chargement et en cas d'erreur : la page a toujours son titre */}
      <PageHeader
        isEntityTitle
        title={
          instrument === null ? (
            symbol
          ) : (
            <span className="inline-flex items-center gap-3 align-top">
              <InstrumentLogo
                logoUrl={instrument.logoUrl}
                name={instrument.name}
                symbol={instrument.symbol}
                size="header"
              />
              {instrument.name}
            </span>
          )
        }
        badges={
          instrument === null ? undefined : (
            <>
              <span className="font-numeric text-sm text-text-muted">{instrument.symbol}</span>
              <SessionStateBadge state={instrument.market.sessionState} />
              {!instrument.isTradable && <NonTradableBadge />}
            </>
          )
        }
      >
        {instrument !== null && (
          <p className="mt-2 flex flex-wrap items-center gap-x-3 text-sm text-text-muted">
            <TermLabel
              label={ASSET_CLASS_LABELS[instrument.assetClass].singular}
              code={ASSET_CLASS_GLOSSARY_CODES[instrument.assetClass]}
            />
            <TermLabel label={instrument.market.name} code="exchange" />
          </p>
        )}
      </PageHeader>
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
          <Tabs
            label="Parties de la fiche"
            value={tab}
            onValueChange={selectTab}
            stickyTopClassName="top-[4.5rem]"
            items={[
              {
                value: "apercu",
                label: "Aperçu",
                content: (
                  <PublicInstrumentOverview
                    instrument={instrument}
                    sheet={sheet}
                    timezone={timezone}
                    loginPath={loginPath}
                  />
                ),
              },
              {
                value: "actualites",
                label: "Actualités",
                content:
                  sheet.headlines === null ? (
                    <Skeleton className="h-64 w-full" />
                  ) : sheet.headlines.articles.length > 0 ? (
                    <Card title={`Actualités : ${instrument.name}`}>
                      <ul className="flex flex-col gap-4">
                        {sheet.headlines.articles.map((article) => (
                          <NewsArticleItem
                            key={article.link}
                            article={article}
                            timezone={timezone}
                          />
                        ))}
                      </ul>
                      <SourcesLine sources={sheet.headlines.sources} timezone={timezone} />
                    </Card>
                  ) : (
                    <EmptyState
                      title="Pas de titre récent"
                      description="Aucune actualité récente ne cite cet instrument."
                    />
                  ),
              },
              {
                value: "donnees",
                label: "Données et provenance",
                content: (
                  <div className="flex flex-col gap-6">
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                      <InstrumentTermsCard instrument={instrument} />
                      <TradingHoursCard market={instrument.market} />
                    </div>
                    <InstrumentHistoryCard instrument={instrument} />
                  </div>
                ),
              },
              {
                value: "liens",
                label: "Liens officiels",
                content: <OfficialLinksCard instrument={instrument} />,
              },
            ]}
          />

          {/* Une seule invitation à la fois : la carte du cours réservé porte déjà la sienne */}
          {instrument.isTradable && !(instrument.isQuoteReserved && tab === "apercu") && (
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
