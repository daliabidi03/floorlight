import { ActivitiesSection } from "./ActivitiesSection";
import { AudienceSection } from "./AudienceSection";
import { DataOriginSection } from "./DataOriginSection";
import { DiscoverClosing } from "./DiscoverClosing";
import { DiscoverFaq } from "./DiscoverFaq";
import { DiscoverHero } from "./DiscoverHero";
import { DiscoverPlanet } from "./DiscoverPlanet";
import { SecuritySection } from "./SecuritySection";
import { ThreeSteps } from "./ThreeSteps";

/**
 * « Découvrir » (EXT-21) : ce qu'est Floorlight, pour tout le monde. Ce qu'on y fait, pour qui,
 * comment commencer, d'où viennent les données, la sécurité, les questions fréquentes. Le récit
 * « Comment fonctionne une salle de marché » garde sa propre adresse.
 */
export function DiscoverPage() {
  return (
    <>
      <DiscoverHero />
      <AudienceSection />
      <ActivitiesSection />
      <ThreeSteps />
      <DataOriginSection />
      <DiscoverPlanet />
      <SecuritySection />
      <DiscoverFaq />
      <DiscoverClosing />
    </>
  );
}
