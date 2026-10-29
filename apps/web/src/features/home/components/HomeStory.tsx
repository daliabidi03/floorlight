import { useEffect } from "react";

import { ComingChapter } from "./ComingChapter";
import { EngineRoomChapter } from "./EngineRoomChapter";
import { HomeFooter } from "./HomeFooter";
import { LearningChapter } from "./LearningChapter";
import { OrderChapter } from "./OrderChapter";
import { PriceChapter } from "./PriceChapter";
import { RiskChapter } from "./RiskChapter";

/**
 * Les chapitres 01 à 07 et le pied de page (ADR-015 D8) : un fichier JavaScript à part, chargé
 * juste après l'ouverture, pour que le premier écran s'affiche sans les attendre. Une adresse qui
 * vise un chapitre y mène dès son arrivée.
 */
export function HomeStory() {
  // Un lien vers un chapitre (sommaire choisi avant l'arrivée des chapitres, ou adresse partagée
  // « /#le-risque ») visait une section qui n'existait pas encore : on y va dès qu'elle existe.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    const chapter = id === "" ? null : document.getElementById(id);
    if (chapter !== null) {
      chapter.scrollIntoView();
      chapter.focus({ preventScroll: true });
    }
  }, []);
  return (
    <>
      <PriceChapter />
      <OrderChapter />
      <RiskChapter />
      <LearningChapter />
      <ComingChapter
        id="ia-et-explicabilite"
        phase="Phase 7"
        lead={
          <p>
            Une IA qui prédit un prix doit dire avec quelle incertitude, et pourquoi. Dans
            Floorlight, chaque prédiction viendra avec son intervalle, la date et la version de son
            modèle, et son explication.
          </p>
        }
        takeaway="un modèle d'IA n'est utile que s'il bat une référence simple et s'il sait expliquer ses choix."
        capabilities={[
          "Prédire les tendances des marchés, avec un intervalle d'incertitude, comparé à une référence simple (naïve, régression linéaire).",
          "Recommander un portefeuille, détecter les anomalies de prix et analyser le sentiment des actualités (FinBERT).",
          "Un agent de trading par renforcement, qui passe ses ordres par le même modèle d'exécution que vous.",
          "Expliquer chaque résultat (SHAP, LIME) : les variables qui ont le plus compté, et dans quel sens.",
        ]}
      />
      <ComingChapter
        id="banques-et-assurance"
        phase="Phases 8 et 9"
        lead={
          <p>
            Une banque tient-elle si les taux bondissent ou si l'économie plonge ? Le stress test
            répond pour des banques conventionnelles et islamiques ; l'actuariat fait de même pour
            l'assurance.
          </p>
        }
        takeaway="un stress test ne prédit pas la crise : il mesure ce qu'il resterait si elle arrivait."
        capabilities={[
          "Définir des scénarios défavorables et leurs chocs, puis les appliquer à des banques conventionnelles et islamiques.",
          "Voir les indicateurs avant et après le choc, et comparer les banques entre elles.",
          "Comprendre pourquoi une banque est plus vulnérable qu'une autre, avec des explications XAI.",
          "Actuariat : tarifer un contrat, prédire les marges, suivre la sinistralité et provisionner (Chain Ladder).",
        ]}
      />
      <EngineRoomChapter />
      <HomeFooter />
    </>
  );
}
