import { useState } from "react";

import { classNames } from "@/shared/lib/class-names";
import { PillTabs } from "@/shared/ui/PillTabs";

import { HomeSectionTitle } from "./HomeSectionTitle";
import { MoversPanel } from "./MoversPanel";

import { RESERVED_HEIGHTS } from "../utils/reserved-heights";

type MarketTab = "EQUITY" | "FOREX" | "COMMODITY" | "BOND" | "BVMT";

const TABS: { value: MarketTab; label: string; to: string }[] = [
  { value: "EQUITY", label: "Actions", to: "/markets?classe=EQUITY" },
  { value: "FOREX", label: "Devises", to: "/markets?classe=FOREX" },
  { value: "COMMODITY", label: "Matières premières", to: "/markets?classe=COMMODITY" },
  { value: "BOND", label: "Obligations", to: "/markets?classe=BOND" },
  { value: "BVMT", label: "Bourse de Tunis", to: "/markets?place=BVMT" },
];

/**
 * Ce qui bouge (ADR-033 D1) : les plus fortes hausses et baisses par classe d'actifs, en onglets
 * pilule, et la Bourse de Tunis. Seul l'onglet ouvert interroge l'API.
 */
export function MarketsByClassSection() {
  const [tab, setTab] = useState<MarketTab>("EQUITY");
  return (
    <section
      aria-labelledby="marches-par-classe"
      className={classNames("home-band-plum", RESERVED_HEIGHTS.movers)}
    >
      <div className="mx-auto flex max-w-[1500px] flex-col gap-8 px-4 py-20 md:px-8 md:py-28">
        <HomeSectionTitle id="marches-par-classe" title="Ce qui bouge." size="quiet" />
        <PillTabs
          label="Marché affiché"
          value={tab}
          onChange={setTab}
          items={TABS.map(({ value, label, to }) => ({
            value,
            label,
            content: (
              <MoversPanel
                name={label}
                selection={value === "BVMT" ? { marketCode: "BVMT" } : { assetClass: value }}
                allTo={to}
              />
            ),
          }))}
        />
      </div>
    </section>
  );
}
