import { ChevronDown, Library } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import type {
  BankSummaryResponse,
  ScenarioResponse,
  StressRunResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { SidePanel } from "@/shared/ui/SidePanel";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Tabs } from "@/shared/ui/Tabs";

import { useBanks } from "../hooks/useBanks";
import { type LaunchStart, useStressLaunch } from "../hooks/useStressLaunch";
import { useStressRun, useStressRuns, useStressScenarios } from "../hooks/useStressTests";
import { relaunchStart, terminalSteps } from "../utils/terminal";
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
import { StressIntro } from "./StressIntro";
import { StressTestForm } from "./StressTestForm";
import { StressGuide } from "./guide/StressGuide";
import { RunView } from "./terminal/RunView";
import { TerminalHeader } from "./terminal/TerminalHeader";
import { TerminalSteps } from "./terminal/TerminalSteps";
import { VariableLinksGraph } from "./VariableLinksGraph";
import { SupervisoryComparisonCard } from "./SupervisoryComparisonCard";
import { UntestedBanks } from "./UntestedBanks";

type LibraryTab = "scenarios" | "crises" | "models" | "banks";
const LIBRARY_TABS: readonly LibraryTab[] = ["scenarios", "crises", "models", "banks"];
/** L'onglet « Comprendre » d'avant (EXT-69) s'ouvre désormais dans le panneau du guide. */
const GUIDE_TAB = "understand";

const OWN_KINDS = ["CUSTOM", "MONTE_CARLO", "REVERSE"];
const MANAGE_PERMISSION = "stress_scenario:manage";
const SCENARIOS_AND_THRESHOLDS = "/stress-testing/scenarios-and-thresholds";

/** L'onglet de la bibliothèque que nomme l'adresse (« ?onglet=banks », recherche globale). */
function libraryTabOf(value: string | null): LibraryTab | null {
  return LIBRARY_TABS.find((tab) => tab === value) ?? null;
}

/**
 * La bibliothèque du stress testing : scénarios, crises rejouées, modèles et banques. Repliée : son
 * contenu n'est monté, et ses données lues, qu'à l'ouverture ; l'adresse peut l'ouvrir sur un onglet.
 */
function StressLibrary({
  banks,
  scenarios,
  initialTab,
  onReplay,
}: {
  banks: BankSummaryResponse[];
  scenarios: ScenarioResponse[];
  initialTab: LibraryTab | null;
  onReplay: (code: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(initialTab !== null);
  const [tab, setTab] = useState<LibraryTab>(initialTab ?? "scenarios");
  const canManageScenarios = useCurrentUser().hasPermission(MANAGE_PERMISSION);
  return (
    <section
      aria-labelledby="bibliotheque"
      className="rounded-card border border-border bg-surface-1"
    >
      <h2 id="bibliotheque" className="text-lg">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => {
            setIsOpen(!isOpen);
          }}
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-card px-5 py-3 text-left focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span className="flex items-center gap-2">
            <Library size={18} aria-hidden="true" className="text-text-muted" />
            Bibliothèque
            {/* Ce qu'elle contient, hors du nom du bouton (un libellé tient en 3 mots, EXT-87) */}
            <span aria-hidden="true" className="text-sm text-text-muted">
              · scénarios, crises, modèles, banques
            </span>
          </span>
          <ChevronDown
            size={18}
            aria-hidden="true"
            className={isOpen ? "rotate-180 text-text-muted" : "text-text-muted"}
          />
        </button>
      </h2>
      {isOpen && (
        <div className="px-5 pb-5">
          <Tabs<LibraryTab>
            label="Bibliothèque du stress testing"
            value={tab}
            onValueChange={setTab}
            items={[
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
                content: <CrisisCatalogue onReplay={onReplay} />,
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
        </div>
      )}
    </section>
  );
}

/**
 * Le terminal, une fois le panel et les scénarios lus : le verdict du dernier
 * test et son évolution, la rangée de configuration, le reste du test, puis la bibliothèque. Sans
 * test, la configuration d'abord et une invitation à lancer le premier.
 */
function StressTerminal({
  banks,
  scenarios,
  run,
  isPublished,
  start,
  newTestRequests,
  onReloadBanks,
  libraryTab,
  onReplay,
}: {
  banks: BankSummaryResponse[];
  scenarios: ScenarioResponse[];
  run: StressRunResponse | null;
  isPublished: boolean;
  start: LaunchStart;
  /** Combien de fois « Nouveau test » a été demandé dans l'en-tête : chaque demande ouvre le formulaire. */
  newTestRequests: number;
  onReloadBanks: () => void;
  libraryTab: LibraryTab | null;
  onReplay: (code: string) => void;
}) {
  const launch = useStressLaunch(banks, scenarios, start);
  const formRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (newTestRequests > 0) {
      formRef.current?.scrollIntoView({ block: "start" });
      formRef.current?.querySelector<HTMLElement>("summary, input, button")?.focus();
    }
  }, [newTestRequests]);
  const steps = terminalSteps({
    hasBanks: launch.chosenBanks.length > 0,
    hasScenario: launch.scenarioCodes.length > 0,
    isRunning: launch.isRunning,
    hasResult: run !== null,
    hasExplanations: false,
  });
  const form = (
    <StressTestForm
      launch={launch}
      banks={banks}
      scenarios={scenarios}
      onReloadBanks={onReloadBanks}
    />
  );
  const isRelaunch = start.banks != null || start.scenarios != null || start.severity != null;
  // Ouvre la configuration si le parcours commence par une relance préremplie.
  return (
    <>
      {/* Les étapes seulement pendant un calcul : toutes cochées, elles ne disaient rien (EXT-250) */}
      {launch.isRunning && <TerminalSteps statuses={steps} />}
      {run === null ? (
        <>
          <div ref={formRef} data-primary>
            {form}
          </div>
          <EmptyState
            title="Aucun stress test pour l'instant"
            description="Lancez un premier test : son verdict, ses indicateurs et ses explications s'afficheront ici."
          />
        </>
      ) : (
        <RunView
          key={run.id}
          run={run}
          banks={banks}
          isPublished={isPublished}
          afterVerdict={
            <div ref={formRef} className="scroll-mt-4">
              <FoldedPanel
                key={newTestRequests}
                title="Lancer un nouveau test"
                initiallyOpen={isRelaunch || newTestRequests > 0}
                mountsOnOpen
              >
                {form}
              </FoldedPanel>
            </div>
          }
        />
      )}
      <StressLibrary
        banks={banks}
        scenarios={scenarios}
        initialTab={libraryTab}
        onReplay={onReplay}
      />
    </>
  );
}

/**
 * Stress testing bancaire (ST-00), en « terminal de risque bancaire » (EXT-212 à EXT-223) : de vraies
 * banques seulement (EXT-181). L'en-tête et « Nouveau test », le
 * dernier résultat (verdict, évolution), le formulaire, puis les pertes et la comparaison, l'espace XAI et les
 * données détaillées, puis la bibliothèque. Le guide et la démonstration s'ouvrent dans un panneau.
 */
export function StressTestingPage() {
  const { banks, problem, retry } = useBanks();
  const { scenarios } = useStressScenarios();
  const { runs, isLoading: isRunListLoading } = useStressRuns();
  const [params] = useSearchParams();
  const chosen = params.get("run") ?? runs?.[0]?.id ?? null;
  const { run, isLoading: isRunLoading } = useStressRun(chosen);
  // Le terminal attend aussi le dernier test : sans cela, la configuration s'affichait d'abord en
  // tête, puis descendait sous le verdict à son arrivée, et se remontait (une bulle ouverte se
  // refermait, EXT-243)
  const isRunSettled = !isRunListLoading && !isRunLoading;
  const [isGuideOpen, setIsGuideOpen] = useState(params.get("onglet") === GUIDE_TAB);
  // Une relance (adresse) ou la crise choisie dans sa fiche (EXT-188) : le terminal repart avec elle
  const [start, setStart] = useState<LaunchStart>(() => relaunchStart(params));
  const [startKey, setStartKey] = useState(0);
  const [newTestRequests, setNewTestRequests] = useState(0);
  const isPublished =
    run !== null && runs?.find((item) => item.id === run.id)?.isPublished === true;
  return (
    <div className="flex flex-col gap-6">
      <TerminalHeader
        title="Stress testing bancaire"
        run={
          run === null ? null : { id: run.id, name: run.scenarioName, computedAt: run.computedAt }
        }
        onOpenGuide={() => {
          setIsGuideOpen(true);
        }}
        {...(run === null
          ? {}
          : {
              onNewTest: () => {
                setNewTestRequests(newTestRequests + 1);
              },
            })}
      />
      {banks !== null && scenarios !== null && isRunSettled && (
        <StressTerminal
          key={startKey}
          banks={banks}
          scenarios={scenarios}
          run={run}
          isPublished={isPublished}
          start={start}
          newTestRequests={newTestRequests}
          onReloadBanks={retry}
          libraryTab={libraryTabOf(params.get("onglet"))}
          onReplay={(code) => {
            setStart({ scenarios: [code] });
            setStartKey(startKey + 1);
            window.scrollTo({ top: 0 });
          }}
        />
      )}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {(banks === null || !isRunSettled) && problem === null && (
        <Skeleton className="h-96 w-full" />
      )}
      <SidePanel open={isGuideOpen} onOpenChange={setIsGuideOpen} title="Guide">
        <div className="flex flex-col gap-6">
          {/* La démonstration guidée d'abord : le principe en cinq secondes (EXT-91, EXT-161) */}
          <StressIntro />
          {/* Puis le guide : il répond à « pourquoi » avant « comment » (EXT-69) */}
          <StressGuide />
        </div>
      </SidePanel>
    </div>
  );
}
