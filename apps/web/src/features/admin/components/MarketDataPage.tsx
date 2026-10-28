import { Tabs } from "@/shared/ui/Tabs";

import { DataSourcesPanel } from "./DataSourcesPanel";
import { InstrumentsPanel } from "./InstrumentsPanel";
import { NewsFeedsPanel } from "./NewsFeedsPanel";

/**
 * Données de marché et actualités (ADM-02) : les instruments du catalogue, les flux d'actualités
 * et les sources citées. Chaque action est inscrite au journal d'audit (ADR-007 D19, D20).
 */
export function MarketDataPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <header>
        <h1 className="text-2xl">Données de marché et actualités</h1>
        <p className="mt-2 text-text-muted">
          D'où viennent les informations affichées sur la plateforme ; chaque changement est inscrit
          au journal d'audit.
        </p>
      </header>
      <Tabs
        label="Données gérées"
        items={[
          { value: "instruments", label: "Instruments", content: <InstrumentsPanel /> },
          { value: "news", label: "Flux d'actualités", content: <NewsFeedsPanel /> },
          { value: "sources", label: "Sources de données", content: <DataSourcesPanel /> },
        ]}
      />
    </div>
  );
}
