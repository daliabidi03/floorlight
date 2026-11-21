import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { MarketSentimentCard } from "@/features/predictions/components/MarketSentimentCard";
import { RisingThemesCard } from "@/features/predictions/components/RisingThemesCard";

import { useInstrumentCatalogue } from "../hooks/useInstrumentCatalogue";
import { NewsCard } from "./NewsCard";

const AI_PERMISSION = "ai:use";
const NEWS_DESCRIPTION =
  "Titres de 12 éditeurs en français et en anglais : banques centrales, BBC, Financial Times, BRI, AllAfrica, African Manager, et Yahoo Finance pour chaque instrument.";

/**
 * L'onglet « Actualités » de Marchés (OBJ-03) : le sentiment et les thèmes (rôles avec l'IA), puis le
 * fil filtrable. Le catalogue entier, qui sert au filtre par instrument, n'est lu qu'ici (EXT-226).
 */
export function MarketsNewsTab() {
  const canUseAi = useCurrentUser().hasPermission(AI_PERMISSION);
  const catalogue = useInstrumentCatalogue();
  return (
    <div className="flex flex-col gap-6">
      {canUseAi && (
        <div className="grid gap-6 2xl:grid-cols-2">
          <MarketSentimentCard />
          <RisingThemesCard />
        </div>
      )}
      <NewsCard
        title="Actualités financières"
        description={NEWS_DESCRIPTION}
        filterInstruments={catalogue.instruments}
      />
    </div>
  );
}
