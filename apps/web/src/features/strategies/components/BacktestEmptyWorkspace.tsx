import { Scale, TrendingDown, TrendingUp } from "lucide-react";

import { LastBacktestLink } from "./LastBacktestLink";
import { LiveStrategiesCard } from "./LiveStrategiesCard";
import { StrategyJournalCard } from "./StrategyJournalCard";

/** Ce que dira le résultat : les trois questions d'un débutant (EXT-250). */
const ANSWERS = [
  {
    icon: TrendingUp,
    title: "Combien aurait-elle gagné ?",
    text: "La valeur de votre capital, jour après jour, frais compris.",
  },
  {
    icon: TrendingDown,
    title: "Quelle aurait été la pire chute ?",
    text: "La plus grosse baisse à supporter en chemin.",
  },
  {
    icon: Scale,
    title: "Mieux qu'acheter et garder ?",
    text: "La comparaison avec un achat gardé sans y toucher.",
  },
];

/**
 * Le centre et la droite de l'espace de travail avant tout résultat (EXT-236) : ni chiffres vides ni
 * graphique artificiel ; ce que le résultat dira, sans répéter les étapes du formulaire de gauche, puis, à droite, le journal de
 * stratégie avec la frise des derniers backtests (EXT-236-R2). Les stratégies en direct remplissent la
 * place sous les étapes, à côté du long formulaire (ADR-115).
 */
export function BacktestEmptyWorkspace({ hasLiveStrategies }: { hasLiveStrategies: boolean }) {
  return (
    <>
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-7 2xl:col-span-1">
        <section
          aria-labelledby="backtest-vide"
          className="flex flex-col gap-4 rounded-card border border-dashed border-border px-6 py-6"
        >
          <div className="flex flex-col gap-2">
            <h2 id="backtest-vide" className="text-lg font-semibold text-text">
              Votre résultat s'affichera ici
            </h2>
            <p className="max-w-prose text-sm text-text-muted">
              Un backtest rejoue une stratégie dans le passé. Il répond à trois questions.
            </p>
          </div>
          <ul className="flex flex-col gap-4">
            {ANSWERS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <Icon size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-accent-text" />
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-text">{title}</span>
                  <span className="text-sm text-text-muted">{text}</span>
                </span>
              </li>
            ))}
          </ul>
          <LastBacktestLink />
        </section>
        {hasLiveStrategies && <LiveStrategiesCard />}
      </div>
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-7 lg:col-start-6 2xl:col-span-1 2xl:col-start-auto">
        <StrategyJournalCard />
      </div>
    </>
  );
}
