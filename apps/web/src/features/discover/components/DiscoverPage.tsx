import { ActivitiesSection } from "./ActivitiesSection";
import { AudienceSection } from "./AudienceSection";
import { DiscoverClosing } from "./DiscoverClosing";
import { DiscoverFaq } from "./DiscoverFaq";
import { DiscoverHero } from "./DiscoverHero";
import { DiscoverPlanet } from "./DiscoverPlanet";
import { ThreeSteps } from "./ThreeSteps";
import { TrustSection } from "./TrustSection";

/**
 * « Découvrir Floorlight » (EXT-21, EXT-97) : ce qu'est le site et ce qu'on y fait, en visuels. Les
 * activités en photographies d'abord, pour qui, trois étapes, la planète des marchés (EXT-11), des
 * chiffres sourcés et un compte protégé en une bande, les questions propres à la page, l'appel à
 * l'action. Chaque autre sujet a sa page : le récit de la salle de marché, les sources, l'auteur.
 */
export function DiscoverPage() {
  return (
    <>
      <DiscoverHero />
      <ActivitiesSection />
      <AudienceSection />
      <ThreeSteps />
      <DiscoverPlanet />
      <TrustSection />
      <DiscoverFaq />
      <DiscoverClosing />
    </>
  );
}
