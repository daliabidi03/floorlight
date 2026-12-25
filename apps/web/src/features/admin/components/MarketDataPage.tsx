import { useUrlTab } from "@/shared/lib/use-url-tab";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Tabs } from "@/shared/ui/Tabs";

import { DataSourcesPanel } from "./DataSourcesPanel";
import { InstrumentsPanel } from "./InstrumentsPanel";
import { NewsFeedsPanel } from "./NewsFeedsPanel";
import { PlaceRegistryPanel } from "./PlaceRegistryPanel";

/**
 * Données de marché et actualités (ADM-02) : les instruments du catalogue, les flux d'actualités
 * et les sources citées. Chaque action est inscrite au journal d'audit (ADR-007 D19, D20).
 */
export function MarketDataPage() {
  const [tab, selectTab] = useUrlTab(["instruments", "news", "sources", "places"]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Données de marché"
        description={
          <>
            D'où viennent les informations affichées sur la plateforme ; chaque changement est
            inscrit au journal d'audit.
          </>
        }
      />
      <Tabs
        label="Données gérées"
        value={tab}
        onValueChange={selectTab}
        items={[
          { value: "instruments", label: "Instruments", content: <InstrumentsPanel /> },
          { value: "news", label: "Flux d'actualités", content: <NewsFeedsPanel /> },
          { value: "sources", label: "Sources de données", content: <DataSourcesPanel /> },
          { value: "places", label: "Registre des places", content: <PlaceRegistryPanel /> },
        ]}
      />
    </div>
  );
}
