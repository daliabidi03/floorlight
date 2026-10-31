import { SectionTitle } from "@/shared/ui/SectionTitle";

import { ComingCard } from "./ComingCard";
import { RiskLightCard } from "./RiskLightCard";
import { UnderTheHoodCard } from "./UnderTheHoodCard";

/**
 * Ce que Floorlight ajoute à un portail de marché (refonte 2) : le feu de risque à manipuler, les
 * modules d'IA, de formation et de stress testing (annoncés tant qu'ils ne sont pas construits), et
 * ce qui tourne sous le capot, mesuré.
 */
export function FloorlightSection() {
  return (
    <section aria-labelledby="propre-a-floorlight" className="flex flex-col gap-5">
      <SectionTitle
        id="propre-a-floorlight"
        title="Apprendre en pratiquant"
        to="/discover"
        description="Ce qu'une salle de marché fait vraiment, à manipuler : chaque chiffre vient des modèles de la plateforme."
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RiskLightCard />
        <UnderTheHoodCard />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <ComingCard
          title="Académie"
          phase="Phase 6"
          description="Des parcours débutant, intermédiaire et avancé, des quiz expliqués, des exercices corrigés dans le simulateur et des scénarios de crise à jouer."
        />
        <ComingCard
          title="IA expliquée"
          phase="Phase 7"
          description="Des prédictions avec leur intervalle d'incertitude, comparées à une référence simple, et l'explication de chaque résultat (SHAP, LIME)."
        />
        <ComingCard
          title="Risk Lab"
          phase="Phases 8 et 9"
          description="Le stress test des banques conventionnelles et islamiques face à des scénarios défavorables, puis l'actuariat d'un produit d'assurance."
        />
      </div>
    </section>
  );
}
