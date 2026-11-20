import { useState } from "react";
import { Link, useSearchParams } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";

import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Tabs } from "@/shared/ui/Tabs";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useBanks } from "../hooks/useBanks";
import { useStressRun, useStressRuns, useStressScenarios } from "../hooks/useStressTests";
import { BankPanels } from "./BankPanels";
import { CrisisCatalogue } from "./CrisisCatalogue";
import { InternationalBanks } from "./InternationalBanks";
import { IslamicComparables } from "./IslamicComparables";
import { ModelComparisonPanel } from "./ModelComparisonPanel";
import { ScenarioEditor } from "./ScenarioEditor";
import { ScenarioGeneration } from "./ScenarioGeneration";
import { ScenarioHeatmap } from "./ScenarioHeatmap";
import { ScenarioList } from "./ScenarioList";
import { ScenarioRanking } from "./ScenarioRanking";
import { StressAssumptionsCard } from "./StressAssumptionsCard";
import { StressRunResult } from "./StressRunResult";
import { StressTestForm } from "./StressTestForm";
import { StressIntro } from "./StressIntro";
import { StressGuide } from "./guide/StressGuide";
import { VariableLinksGraph } from "./VariableLinksGraph";
import { SupervisoryComparisonCard } from "./SupervisoryComparisonCard";
import { UntestedBanks } from "./UntestedBanks";

type StressTab = "understand" | "test" | "scenarios" | "crises" | "models" | "banks";
const TABS: readonly StressTab[] = ["understand", "test", "scenarios", "crises", "models", "banks"];

/** L'onglet demandé par l'adresse (« ?onglet=banks », depuis la recherche globale), sinon le lancement. */
function tabOf(value: string | null): StressTab {
  return TABS.find((tab) => tab === value) ?? "test";
}

const OWN_KINDS = ["CUSTOM", "MONTE_CARLO", "REVERSE"];
const MANAGE_PERMISSION = "stress_scenario:manage";
const SCENARIOS_AND_THRESHOLDS = "/stress-testing/scenarios-and-thresholds";

/**
 * Stress testing bancaire (ST-00) : de vraies banques seulement (EXT-181) : les banques cotées, les
 * deux groupes publiés par la BCT et les banques de l'EBA. Les anciens profils fictifs ne se
 * relisent que dans l'historique.
 */
export function StressTestingPage() {
  const { banks, problem, retry } = useBanks();
  const { scenarios } = useStressScenarios();
  const { runs } = useStressRuns();
  const [params] = useSearchParams();
  const chosen = params.get("run") ?? runs?.[0]?.id ?? null;
  const { run } = useStressRun(chosen);
  const [tab, setTab] = useState<StressTab>(() => tabOf(params.get("onglet")));
  // La crise choisie dans sa fiche (EXT-188) : le formulaire repart avec elle
  const [replayed, setReplayed] = useState<string | null>(null);
  const canManageScenarios = useCurrentUser().hasPermission(MANAGE_PERMISSION);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Stress testing bancaire" />
      {banks !== null && <StressIntro />}
      {banks !== null && scenarios !== null && (
        <Tabs<StressTab>
          label="Parties du stress testing"
          value={tab}
          onValueChange={setTab}
          items={[
            {
              // Le guide d'abord dans la rangée : il répond à « pourquoi » avant « comment » (EXT-69)
              value: "understand",
              label: "Comprendre",
              content: <StressGuide />,
            },
            {
              value: "test",
              label: "Lancer un test",
              content: (
                <div className="flex flex-col gap-6">
                  <StressTestForm
                    key={replayed ?? "default"}
                    banks={banks}
                    scenarios={scenarios}
                    onReloadBanks={retry}
                    initialScenario={replayed}
                  />
                  {run !== null && (
                    <StressRunResult
                      key={run.id}
                      run={run}
                      banks={banks}
                      isPublished={runs?.find((item) => item.id === run.id)?.isPublished === true}
                    />
                  )}
                </div>
              ),
            },
            {
              value: "scenarios",
              label: "Scénarios",
              content: (
                <div className="flex flex-col gap-6">
                  {canManageScenarios && (
                    <p className="text-sm text-text-muted">
                      Publier un scénario pour tous, ou régler les seuils des zones :{" "}
                      <Link
                        to={SCENARIOS_AND_THRESHOLDS}
                        className="font-medium text-accent-text underline underline-offset-4"
                      >
                        Scénarios et seuils
                      </Link>
                    </p>
                  )}
                  <ScenarioHeatmap banks={banks} />
                  <ScenarioRanking banks={banks} />
                  <ScenarioGeneration banks={banks} />
                  <VariableLinksGraph />
                  <ScenarioEditor scenarios={scenarios} />
                  <ScenarioList
                    scenarios={scenarios.filter((item) => OWN_KINDS.includes(item.kind))}
                  />
                </div>
              ),
            },
            {
              // Les crises rejouées et leur fiche (EXT-163, EXT-164)
              value: "crises",
              label: "Crises",
              content: (
                <CrisisCatalogue
                  onReplay={(code) => {
                    setReplayed(code);
                    setTab("test");
                  }}
                />
              ),
            },
            {
              value: "models",
              label: "Modèles",
              content: (
                <div className="flex flex-col gap-6">
                  <StressAssumptionsCard />
                  <ModelComparisonPanel />
                </div>
              ),
            },
            {
              value: "banks",
              label: "Banques",
              content: (
                <div className="flex flex-col gap-6">
                  <BankPanels banks={banks} />
                  <UntestedBanks />
                  <IslamicComparables />
                  <InternationalBanks />
                  <SupervisoryComparisonCard />
                </div>
              ),
            },
          ]}
        />
      )}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {banks === null && problem === null && <Skeleton className="h-96 w-full" />}
    </div>
  );
}
