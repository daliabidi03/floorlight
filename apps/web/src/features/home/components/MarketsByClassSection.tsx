import { useState } from "react";

import { MacroIndicatorsCard } from "@/features/markets/components/MacroIndicatorsCard";
import { PillTabs } from "@/shared/ui/PillTabs";
import { SectionTitle } from "@/shared/ui/SectionTitle";

import { MoversPanel } from "./MoversPanel";

type MarketTab = "EQUITY" | "FOREX" | "COMMODITY" | "BOND" | "BVMT" | "ECONOMY";

const TABS: { value: MarketTab; label: string; to: string }[] = [
  { value: "EQUITY", label: "Actions", to: "/markets?classe=EQUITY" },
  { value: "FOREX", label: "Devises", to: "/markets?classe=FOREX" },
  { value: "COMMODITY", label: "Matières premières", to: "/markets?classe=COMMODITY" },
  { value: "BOND", label: "Obligations", to: "/markets?classe=BOND" },
  { value: "BVMT", label: "Bourse de Tunis", to: "/markets?place=BVMT" },
  { value: "ECONOMY", label: "Économie", to: "/markets#economie" },
];

/**
 * Les marchés par classe d'actifs (refonte 2), en onglets pilule : actions, devises, matières
 * premières, obligations, la Bourse de Tunis et l'économie (chiffres officiels). Seul l'onglet
 * ouvert interroge l'API.
 */
export function MarketsByClassSection() {
  const [tab, setTab] = useState<MarketTab>("EQUITY");
  return (
    <section aria-labelledby="marches-par-classe" className="flex flex-col gap-5">
      <SectionTitle
        id="marches-par-classe"
        title="Marchés"
        to="/markets"
        description="Les plus fortes hausses et baisses, les plus actifs et les plus volatils de chaque marché."
      />
      <PillTabs
        label="Marché affiché"
        value={tab}
        onChange={setTab}
        items={TABS.map(({ value, label, to }) => ({
          value,
          label,
          content:
            value === "ECONOMY" ? (
              <MacroIndicatorsCard title="Les chiffres officiels des grandes économies" />
            ) : (
              <MoversPanel
                name={label}
                selection={value === "BVMT" ? { marketCode: "BVMT" } : { assetClass: value }}
                allTo={to}
              />
            ),
        }))}
      />
    </section>
  );
}
