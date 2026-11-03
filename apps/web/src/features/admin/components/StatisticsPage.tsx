import { useSearchParams } from "react-router";

import { PageHeader } from "@/shared/ui/PageHeader";
import { Tabs } from "@/shared/ui/Tabs";

import { ArenaStatisticsPanel } from "./ArenaStatisticsPanel";
import { ClientPerformancePanel } from "./ClientPerformancePanel";
import { StatisticsOverview } from "./StatisticsOverview";

/** L'onglet ouvert vit dans l'adresse (`?onglet=arene`) : un lien y mène directement. */
const TAB_PARAMETER = "onglet";
const OVERVIEW_TAB = "vue-d-ensemble";
const TABS = [OVERVIEW_TAB, "clients", "arene"];

/**
 * Statistiques de la plateforme (ADM-11), les clients avec leurs performances (ADM-09) et l'Arène
 * (concours et défis, ADR-026 D8).
 */
export function StatisticsPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get(TAB_PARAMETER) ?? OVERVIEW_TAB;
  const tab = TABS.includes(requested) ? requested : OVERVIEW_TAB;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Comment la plateforme est-elle utilisée ?"
        description={
          <>
            Clients actifs, ordres, instruments, rendements et usage des modules, chaque client avec
            ses performances, puis les concours et les défis de l'Arène. Les clients de
            démonstration (ADR-017) peuvent être comptés à part.
          </>
        }
      />
      <Tabs
        label="Statistiques"
        value={tab}
        onValueChange={(value) => {
          setParams({ [TAB_PARAMETER]: value }, { replace: true });
        }}
        items={[
          { value: OVERVIEW_TAB, label: "Vue d'ensemble", content: <StatisticsOverview /> },
          {
            value: "clients",
            label: "Clients et performances",
            content: <ClientPerformancePanel />,
          },
          { value: "arene", label: "Arène", content: <ArenaStatisticsPanel /> },
        ]}
      />
    </div>
  );
}
