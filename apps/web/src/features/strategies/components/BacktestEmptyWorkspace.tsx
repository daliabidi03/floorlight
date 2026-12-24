import { LiveStrategiesCard } from "./LiveStrategiesCard";
import { StrategyJournalCard } from "./StrategyJournalCard";

/** Les étapes de l'état vide : les quatre sections numérotées de la colonne de gauche, puis le lancement. */
const STEPS = [
  { title: "Instrument", text: "L'actif à rejouer, dans son historique." },
  {
    title: "Stratégies",
    text: "Un préréglage, la bibliothèque, ou la vôtre, construite sans code.",
  },
  { title: "Paramètres du backtest", text: "La période et le capital de départ." },
  { title: "Gestion du risque", text: "Des protections communes, si vous le souhaitez." },
  {
    title: "Lancer le backtest",
    text: "Les performances, la courbe et les ordres s'affichent ici.",
  },
];

/**
 * Le centre et la droite de l'espace de travail avant tout résultat (EXT-236) : ni chiffres vides ni
 * graphique artificiel ; les trois étapes du formulaire de gauche, puis, à droite, le journal de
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
              Aucun backtest affiché
            </h2>
            <p className="max-w-prose text-sm text-text-muted">
              Un backtest rejoue une stratégie sur le passé d'un instrument, frais compris.
            </p>
          </div>
          <ol className="flex flex-col gap-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-accent font-numeric text-sm text-accent-text">
                  {index + 1}
                </span>
                <span className="flex flex-col gap-0.5 pt-0.5">
                  <span className="text-sm font-medium text-text">{step.title}</span>
                  <span className="text-sm text-text-muted">{step.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
        {hasLiveStrategies && <LiveStrategiesCard />}
      </div>
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-7 lg:col-start-6 2xl:col-span-1 2xl:col-start-auto">
        <StrategyJournalCard />
      </div>
    </>
  );
}
