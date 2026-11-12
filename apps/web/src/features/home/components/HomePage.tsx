import { useReducedMotion } from "motion/react";
import { useRef } from "react";

import "../home.css";
import { useHomeMark } from "../hooks/useHomeMark";
import { useRevealObserver } from "../hooks/useRevealObserver";
import { useScrollChoreography } from "../hooks/useScrollChoreography";
import { EconomyBand } from "./EconomyBand";
import { HeroStage } from "./HeroStage";
import { HomeFaq } from "./HomeFaq";
import { MarketsStage } from "./MarketsStage";
import { MarketSummaryBand } from "./MarketSummaryBand";
import { ModulesTable } from "./ModulesTable";
import { RevealStage } from "./RevealStage";
import { StatementBand } from "./StatementBand";

/**
 * Page d'accueil publique, « scroll-chorégraphiée » (ADR-063) : trois étages épinglés (l'ouverture,
 * la révélation du port de nuit, les quatre marchés) entre des bandes sur fonds alternés (la
 * phrase, le résumé des marchés, l'économie, « Ce que vous trouvez ici », les questions). Un seul gestionnaire de défilement écrit les
 * valeurs animées, un seul IntersectionObserver fait apparaître les éléments. Avec moins
 * d'animations : des sections ordinaires, sans épinglage ni mots découpés.
 */
export function HomePage() {
  const root = useRef<HTMLDivElement>(null);
  const isMoving = useReducedMotion() !== true;
  useHomeMark();
  useRevealObserver(isMoving);
  useScrollChoreography(root, isMoving);
  return (
    <div ref={root} className="didone">
      <div aria-hidden="true" data-page-progress="" className="d-rail" />
      <HeroStage />
      <StatementBand />
      <RevealStage />
      <MarketsStage />
      <MarketSummaryBand />
      <EconomyBand />
      <ModulesTable />
      <HomeFaq />
    </div>
  );
}
