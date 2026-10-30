import { PageHeader } from "@/shared/ui/PageHeader";
import { Tabs } from "@/shared/ui/Tabs";

import { ClientPerformancePanel } from "./ClientPerformancePanel";
import { StatisticsOverview } from "./StatisticsOverview";

/** Statistiques de la plateforme (ADM-11) et les clients avec leurs performances (ADM-09). */
export function StatisticsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Comment la plateforme est-elle utilisée ?"
        description={
          <>
            Clients actifs, ordres, instruments, rendements et usage des modules, puis chaque client
            avec ses performances. Les clients de démonstration (ADR-017) peuvent être comptés à
            part.
          </>
        }
      />
      <Tabs
        label="Statistiques"
        items={[
          { value: "vue-d-ensemble", label: "Vue d'ensemble", content: <StatisticsOverview /> },
          {
            value: "clients",
            label: "Clients et performances",
            content: <ClientPerformancePanel />,
          },
        ]}
      />
    </div>
  );
}
