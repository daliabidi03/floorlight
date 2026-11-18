import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { Tabs } from "@/shared/ui/Tabs";

import { BreakingPoints } from "./BreakingPoints";
import { CreditRiskPanel } from "./CreditRiskPanel";
import { LiquidityPanel } from "./LiquidityPanel";
import { PeersPanel } from "./PeersPanel";
import { SeverityComparison } from "./SeverityComparison";
import { TornadoChart } from "./TornadoChart";

type AnalysisTab = "levels" | "breaking" | "sensitivity" | "credit" | "liquidity" | "peers";

/**
 * Ce qu'un superviseur regarde (EXT-135 à EXT-141) : les trois niveaux côte à côte, le point de
 * rupture, la tornade, le crédit de Vasicek, la liquidité et les pairs publiés. Des onglets : une
 * analyse à la fois, la page ne s'allonge pas. Rien pour un test calculé avant le 17/11/2026.
 */
export function StressAnalyses({ run }: { run: StressRunResponse }) {
  if (run.severityLevels.length === 0) {
    return null;
  }
  return (
    <Card
      title="Ce qu'un superviseur regarde"
      actions={<DataBadge kind="simulated" />}
      headingLevel={3}
    >
      <Tabs<AnalysisTab>
        label="Analyses du stress test"
        items={[
          { value: "levels", label: "Trois niveaux", content: <SeverityComparison run={run} /> },
          { value: "breaking", label: "Point de rupture", content: <BreakingPoints run={run} /> },
          { value: "sensitivity", label: "Sensibilité", content: <TornadoChart run={run} /> },
          { value: "credit", label: "Crédit", content: <CreditRiskPanel run={run} /> },
          { value: "liquidity", label: "Liquidité", content: <LiquidityPanel run={run} /> },
          { value: "peers", label: "Pairs", content: <PeersPanel run={run} /> },
        ]}
      />
    </Card>
  );
}
