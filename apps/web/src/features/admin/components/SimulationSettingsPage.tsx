import { useSearchParams } from "react-router";

import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Tabs } from "@/shared/ui/Tabs";

import { useEngineSettings } from "../hooks/useEngineSettings";
import { CurrentModeSummary } from "./CurrentModeSummary";
import { DataModeForm } from "./DataModeForm";
import { ExecutionParametersCard } from "./ExecutionParametersCard";
import { IslamicScreeningSettingsCard } from "./IslamicScreeningSettingsCard";
import { InstrumentModelsPanel } from "./InstrumentModelsPanel";
import { SettingsHistory } from "./SettingsHistory";
import { YieldCurvesPanel } from "./YieldCurvesPanel";
import { PageHeader } from "@/shared/ui/PageHeader";

/** Les onglets, par thème ; leur nom vit dans l'adresse (`?onglet=courbes`). */
const TABS = ["mode", "modeles", "courbes", "execution", "conformite", "historique"] as const;
type SettingsTab = (typeof TABS)[number];
const TAB_PARAMETER = "onglet";

function isSettingsTab(value: string | null): value is SettingsTab {
  return TABS.some((tab) => tab === value);
}

/**
 * Paramètres de simulation (ADM-06, refonte 2 ADR-022 D11), groupés par thème en onglets : mode des
 * données et rejeu, modèles de prix, courbes des taux, coûts d'exécution, historique des
 * modifications. Chaque réglage dit ce qu'il change, ses bornes, sa valeur par défaut et l'effet
 * de la valeur saisie ; rien n'est enregistré sans confirmation, et tout est audité.
 */
export function SimulationSettingsPage() {
  const { settings, isLoading, error, retry } = useEngineSettings();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get(TAB_PARAMETER);
  const tab: SettingsTab = isSettingsTab(requested) ? requested : "mode";
  const problem = error === null ? null : toProblem(error);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Paramètres de simulation"
        description="Chaque réglage s'applique à toute la plateforme dans la seconde, après confirmation ; chaque changement est inscrit au journal d'audit."
      />
      {isLoading && <Skeleton className="h-64 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {settings !== null && (
        <>
          <Tabs
            label="Thèmes des paramètres de simulation"
            value={tab}
            onValueChange={(value) => {
              setSearchParams(
                (current) => {
                  const next = new URLSearchParams(current);
                  next.set(TAB_PARAMETER, value);
                  return next;
                },
                { replace: true },
              );
            }}
            items={[
              {
                value: "mode",
                label: "Mode et rejeu",
                content: (
                  // Le formulaire juste sous les onglets, le mode actuel à côté (EXT-243, partie C)
                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
                    <div className="min-w-0" data-primary>
                      <Card title="Changer de mode">
                        {/* Recréé à chaque nouvelle version : le formulaire repart des réglages enregistrés */}
                        <DataModeForm key={settings.version} settings={settings} />
                      </Card>
                    </div>
                    <Card title="Mode actuel">
                      <CurrentModeSummary settings={settings} />
                    </Card>
                  </div>
                ),
              },
              { value: "modeles", label: "Modèles de prix", content: <InstrumentModelsPanel /> },
              { value: "courbes", label: "Courbes des taux", content: <YieldCurvesPanel /> },
              { value: "execution", label: "Exécution", content: <ExecutionParametersCard /> },
              {
                value: "conformite",
                label: "Conformité islamique",
                content: <IslamicScreeningSettingsCard />,
              },
              { value: "historique", label: "Historique", content: <SettingsHistory /> },
            ]}
          />
        </>
      )}
    </div>
  );
}
