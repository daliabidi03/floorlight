import type {
  InstrumentSummary,
  MarketResponse,
  MarketStatusResponse,
} from "@/shared/lib/api/generated/market-engine";
import { Tabs } from "@/shared/ui/Tabs";

import { useLiveQuotes } from "../hooks/useLiveQuotes";
import { ASSET_CLASS_LABELS, ASSET_CLASSES } from "../utils/labels";
import { InstrumentsTable } from "./InstrumentsTable";

interface InstrumentTabsProps {
  /** Instruments affichés (après la recherche). */
  instruments: InstrumentSummary[];
  /** Tout le catalogue : les cotations restent suivies pendant une recherche. */
  catalogueSymbols: string[];
  marketsByCode: Map<string, MarketResponse>;
  /** État du fil : origine des prix de la plateforme (badge « Prix en direct ») et fournisseurs. */
  feedStatus: MarketStatusResponse | null;
}

/**
 * Onglets des classes d'actifs, avec les cotations en direct. Seul ce composant suit les
 * cotations : le reste de la page Marchés (actualités, macroéconomie) ne se redessine pas à
 * chaque cotation (NFR-01).
 */
export function InstrumentTabs({
  instruments,
  catalogueSymbols,
  marketsByCode,
  feedStatus,
}: InstrumentTabsProps) {
  const { quotes } = useLiveQuotes(catalogueSymbols);
  return (
    <Tabs
      label="Classes d'actifs"
      items={[
        {
          value: "ALL",
          label: `Tous (${String(instruments.length)})`,
          content: (
            <InstrumentsTable
              caption="Tous les instruments"
              instruments={instruments}
              marketsByCode={marketsByCode}
              quotes={quotes}
              feedStatus={feedStatus}
            />
          ),
        },
        ...ASSET_CLASSES.map((assetClass) => {
          const ofClass = instruments.filter((instrument) => instrument.assetClass === assetClass);
          const label = ASSET_CLASS_LABELS[assetClass].plural;
          return {
            value: assetClass,
            label: `${label} (${String(ofClass.length)})`,
            content: (
              <InstrumentsTable
                caption={label}
                instruments={ofClass}
                marketsByCode={marketsByCode}
                quotes={quotes}
                feedStatus={feedStatus}
              />
            ),
          };
        }),
      ]}
    />
  );
}
