import { useState } from "react";

import { formatDate } from "@/shared/i18n/format";
import type {
  BacktestResponse,
  StrategyResultResponse,
} from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { SelectField } from "@/shared/ui/SelectField";
import { StatusPill } from "@/shared/ui/StatusPill";
import { Tabs } from "@/shared/ui/Tabs";

import { BacktestFigures } from "./BacktestFigures";
import { BacktestGuide } from "./BacktestGuide";
import { BacktestMetricsTable } from "./BacktestMetricsTable";
import { BacktestReportButton } from "./BacktestReportButton";
import { BacktestVerdict } from "./BacktestVerdict";
import { DrawdownCard } from "./DrawdownCard";
import { EquityCurvesCard } from "./EquityCurvesCard";
import { MonthlyReturnsCard } from "./MonthlyReturnsCard";
import { PositionsOutcomeCard } from "./PositionsOutcomeCard";
import { StrategyExplanationCard } from "./StrategyExplanationCard";
import { StrategyRulesCard } from "./StrategyRulesCard";
import { TradesJournalCard } from "./TradesJournalCard";

interface BacktestResultViewProps {
  backtest: BacktestResponse;
  /** La stratégie dont la bande de chiffres et le journal des ordres disent le détail. */
  detailed: StrategyResultResponse;
  onDetailedChange: (key: string) => void;
}

type AnalysisTab = "overview" | "transactions" | "risk" | "explanation";

/** La hauteur de la courbe de valeur, pièce maîtresse du panneau (image 1). */
const CURVE_HEIGHT = 300;

/**
 * Le résultat d'un backtest, au centre de l'espace de travail (EXT-232 ; composition de l'image 1,
 * EXT-236-R2) : un panneau de résultats (son nom, son état et son rapport ; l'instrument et la
 * période, la stratégie détaillée ; la grande courbe de valeur, puis les six chiffres dessous), et
 * dessous des onglets d'analyse : vue d'ensemble (mesures de chaque stratégie), transactions
 * (gagnantes et perdantes, journal des ordres), risque (mois et baisses), explication. Ce qui a
 * été rejoué et comment est dans le journal de stratégie, à droite.
 */
export function BacktestResultView({
  backtest,
  detailed,
  onDetailedChange,
}: BacktestResultViewProps) {
  const [tab, setTab] = useState<AnalysisTab>("overview");
  return (
    <div className="flex flex-col gap-6">
      <Card
        isPanel
        isTitleOnOneLine
        title={backtest.name}
        actions={<BacktestReportButton backtest={backtest} />}
      >
        <div className="flex flex-col gap-5">
          {/* L'instrument et la période sur une ligne, au-dessus de la courbe (image 1) */}
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-numeric text-xl font-semibold text-text">{backtest.symbol}</span>
            <span className="text-sm text-text-muted">
              Du {formatDate(backtest.firstDay)} au {formatDate(backtest.lastDay)} ·{" "}
              {backtest.strategies.length} stratégie
              {backtest.strategies.length > 1 ? "s" : ""}
            </span>
            {/* Un résultat ouvert est un calcul terminé : le job a réussi, sinon rien à montrer. Sur
                la ligne de l'instrument, il laisse sa place au nom du backtest (critique du 23/11) */}
            <StatusPill tone="positive">Terminé</StatusPill>
          </p>
          <BacktestVerdict strategies={backtest.strategies} />
          <EquityCurvesCard backtest={backtest} isEmbedded height={CURVE_HEIGHT} />
          {/* Les six chiffres sous la courbe, séparés d'elle par un filet (image 1) ; le choix de la
              stratégie détaillée dans l'en-tête du résumé : il dit de qui parlent les chiffres */}
          <div className="flex flex-col gap-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h3 className="text-sm font-semibold text-text">
                Résumé des performances
                {backtest.strategies.length === 1 && (
                  <span className="font-normal text-text-muted"> : {detailed.name}</span>
                )}
              </h3>
              {backtest.strategies.length > 1 && (
                <SelectField
                  label="Stratégie détaillée"
                  value={detailed.key}
                  onChange={(event) => {
                    onDetailedChange(event.target.value);
                  }}
                  options={backtest.strategies.map((item) => ({
                    value: item.key,
                    label: item.name,
                  }))}
                  className="w-full sm:w-60"
                />
              )}
            </div>
            <BacktestFigures strategy={detailed} currency={backtest.currency} />
          </div>
          <MoreDetails label="Comment c'est calculé">
            <p className="text-sm text-text-muted">
              Chaque jour, la stratégie décide à la clôture. Son ordre passe le lendemain à
              l'ouverture, avec la fourchette et les frais du trading manuel.
            </p>
            <p className="text-sm text-text-muted">
              Modèle d'exécution {backtest.executionModelVersion}, paramètres version{" "}
              {backtest.executionParametersVersion}. Sharpe calculé avec un taux sans risque nul.
            </p>
          </MoreDetails>
        </div>
      </Card>
      {/* Les onglets d'analyse (image 1), au style unique de l'application (ADR-049 D1) : seul
          l'onglet ouvert est dessiné */}
      <div className="rounded-card border border-border bg-surface-1 px-4 pt-2 pb-5 sm:px-5">
        <Tabs<AnalysisTab>
          label="Analyse du backtest"
          value={tab}
          onValueChange={setTab}
          items={[
            {
              value: "overview",
              label: "Vue d'ensemble",
              content: (
                <div className="flex flex-col gap-3 pt-4">
                  <h3 className="text-sm font-semibold text-text">Mesures de chaque stratégie</h3>
                  <BacktestMetricsTable backtest={backtest} />
                </div>
              ),
            },
            {
              value: "transactions",
              label: "Transactions",
              content: (
                <div className="grid grid-cols-1 gap-6 pt-4 2xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] 2xl:items-start">
                  <PositionsOutcomeCard strategy={detailed} currency={backtest.currency} />
                  <TradesJournalCard
                    strategy={detailed}
                    currency={backtest.currency}
                    symbol={backtest.symbol}
                  />
                </div>
              ),
            },
            {
              value: "risk",
              label: "Risque",
              content: (
                <div className="flex flex-col gap-6 pt-4">
                  <p className="text-sm text-text-muted">
                    Mois par mois et baisses de {detailed.name}.
                  </p>
                  <MonthlyReturnsCard strategy={detailed} symbol={backtest.symbol} />
                  <DrawdownCard strategy={detailed} symbol={backtest.symbol} />
                </div>
              ),
            },
            {
              value: "explanation",
              label: "Explication",
              content: (
                <div className="flex flex-col gap-6 pt-4">
                  <StrategyExplanationCard backtest={backtest} />
                  <StrategyRulesCard backtest={backtest} />
                  <BacktestGuide />
                </div>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
}
