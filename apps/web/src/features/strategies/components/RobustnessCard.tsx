import { useState } from "react";

import type {
  BacktestResponse,
  StrategyTemplateResponse,
} from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { JobProgress } from "@/shared/ui/JobProgress";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useRobustnessStudy } from "../hooks/useRobustnessStudy";
import { isFinished } from "../utils/job-message";
import { isTunable } from "../utils/robustness";
import { GoLiveForm } from "./GoLiveForm";

interface RobustnessCardProps {
  backtest: BacktestResponse;
  templates: readonly StrategyTemplateResponse[];
  /** La marche en direct passe des ordres : réservée à qui gère des portefeuilles (EXT-16). */
  canGoLive: boolean;
}

/**
 * Peut-on croire ce backtest ? Trois tests lancés à la demande (EXT-14, EXT-15, EXT-35) : l'éventail
 * des chemins possibles, l'épreuve face à l'incertitude (autres histoires, sous-périodes, frais et
 * réglages, avec un verdict), et le réglage jugé sur des séances gardées, quand il y a un réglage.
 */
export function RobustnessCard({ backtest, templates, canGoLive }: RobustnessCardProps) {
  const study = useRobustnessStudy();
  const [strategyKey, setStrategyKey] = useState(backtest.strategies[0]?.key ?? "");
  const strategy = backtest.strategies.find((item) => item.key === strategyKey);
  const canTune = strategy !== undefined && isTunable(strategy.templateId, templates);
  const isBusy = study.isStarting || (study.job !== null && !isFinished(study.job.status));

  return (
    // Les tests et la marche en direct partagent la stratégie choisie : le titre dit les deux
    // quand le compte peut faire tourner une stratégie (critique du 23/11/2026)
    <Card
      isPanel
      title={canGoLive ? "Éprouver puis faire tourner" : "Tests de robustesse"}
      description="Un backtest n'est qu'une histoire parmi d'autres : ces tests disent quelle confiance lui accorder."
      headingLevel={3}
    >
      <div className="flex flex-col gap-4">
        {backtest.strategies.length > 1 && (
          <SelectField
            label="Stratégie à tester"
            className="max-w-sm"
            value={strategyKey}
            options={backtest.strategies.map((item) => ({ value: item.key, label: item.name }))}
            onChange={(event) => {
              setStrategyKey(event.target.value);
            }}
          />
        )}
        {/* Petits boutons : dans la colonne de droite (EXT-232), chacun tient sur une ligne */}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={isBusy}
            onClick={() => {
              study.runPaths(backtest.id, strategyKey);
            }}
          >
            Voir 200 chemins possibles
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={isBusy}
            onClick={() => {
              study.runUncertainty(backtest.id, strategyKey);
            }}
          >
            Éprouver face à l'incertitude
          </Button>
          {canTune && (
            <Button
              variant="secondary"
              size="sm"
              disabled={isBusy}
              onClick={() => {
                study.runTuning({
                  symbol: backtest.symbol,
                  firstDay: backtest.firstDay,
                  lastDay: backtest.lastDay,
                  initialCapital: backtest.initialCapital,
                  templateId: strategy.templateId ?? "",
                });
              }}
            >
              Chercher le surapprentissage
            </Button>
          )}
        </div>
        {/* L'explication des tests repliée (ADR-104 D7) : la colonne garde ses boutons en tête */}
        <MoreDetails label="Méthode des tests">
          <p className="text-sm text-text-muted">
            <TermLabel label="Le bootstrap par blocs" code="block-bootstrap" /> refait l'historique
            ; le <TermLabel label="surapprentissage" code="overfitting" /> se voit sur des séances
            gardées de côté.{" "}
            {!canTune &&
              "Cette stratégie n'a aucun réglage à vérifier : seul l'éventail s'applique."}
          </p>
        </MoreDetails>
        {study.problem !== null && (
          <Notice tone="error" title="Test refusé">
            {study.problem}
          </Notice>
        )}
        {study.jobId !== null && study.job !== null && (
          <JobProgress
            title="Test de robustesse"
            status={study.job.status}
            progress={study.job.progress}
            message={study.job.message}
            error={study.job.error}
            onCancel={study.cancel}
            isCancelling={study.isCancelling}
          />
        )}
        {study.jobId !== null && study.job === null && study.jobError !== null && (
          <ErrorState message="Ce calcul est introuvable ou n'est plus lisible." />
        )}
        {canGoLive && (
          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <p className="text-sm font-medium text-text">En direct</p>
            <p className="text-xs text-text-muted">
              Branchez-la sur les cotations en direct, en argent virtuel.
            </p>
            <GoLiveForm backtest={backtest} strategyKey={strategyKey} />
          </div>
        )}
      </div>
    </Card>
  );
}
