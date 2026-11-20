import { Database } from "lucide-react";

import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { Tabs } from "@/shared/ui/Tabs";

import { BankTypeComparison } from "../BankTypeComparison";
import { IndicatorTrajectories } from "../IndicatorTrajectories";
import { ShockTrajectories } from "../ShockTrajectories";
import { StressAnalyses } from "../StressAnalyses";
import { StressRunResult } from "../StressRunResult";
import { typeSummaries } from "../../utils/stress-results";

type DetailTab = "full" | "years" | "shocks" | "supervisor" | "types";

/**
 * « Données détaillées » (EXT-223) : rien n'est retiré, tout est rangé, un onglet à la fois. Les
 * résultats complets (scénario, publication, chaque banque, méthode), les valeurs annuelles de tous
 * les indicateurs, les chocs du scénario, ce qu'un superviseur regarde (trois niveaux, point de
 * rupture, tornade, crédit, liquidité, pairs) et la comparaison par type de banque.
 */
export function RunDetails({
  run,
  isPublished,
  isReadOnly,
}: {
  run: StressRunResponse;
  isPublished: boolean;
  isReadOnly: boolean;
}) {
  return (
    <section aria-labelledby="donnees-detaillees" className="flex flex-col gap-4">
      <h2 id="donnees-detaillees" className="flex items-center gap-2 text-lg">
        <Database size={18} aria-hidden="true" className="text-text-muted" />
        Données détaillées
      </h2>
      {/* Les valeurs annuelles d'abord : toutes les banques, tous les indicateurs, en une courbe */}
      <Tabs<DetailTab>
        label="Données détaillées du stress test"
        defaultValue="years"
        items={[
          {
            value: "full",
            label: "Résultats complets",
            content: (
              <StressRunResult run={run} isPublished={isPublished} isReadOnly={isReadOnly} />
            ),
          },
          {
            value: "years",
            label: "Valeurs annuelles",
            content: <IndicatorTrajectories run={run} />,
          },
          {
            value: "shocks",
            label: "Paramètres et chocs",
            content: (
              <ShockTrajectories
                label={`Chocs de « ${run.scenarioName} », année par année`}
                shocks={run.shocks}
                years={run.years}
              />
            ),
          },
          {
            value: "supervisor",
            label: "Analyses du superviseur",
            content:
              run.severityLevels.length === 0 ? (
                <p className="text-sm text-text-muted">
                  Ces analyses existent pour les tests calculés depuis le 17/11/2026.
                </p>
              ) : (
                <StressAnalyses run={run} />
              ),
          },
          {
            value: "types",
            label: "Par type de banque",
            content:
              typeSummaries(run).length === 0 ? (
                <p className="text-sm text-text-muted">
                  Ce test ne compte qu'un type de banque : rien à comparer.
                </p>
              ) : (
                <BankTypeComparison run={run} />
              ),
          },
        ]}
      />
    </section>
  );
}
