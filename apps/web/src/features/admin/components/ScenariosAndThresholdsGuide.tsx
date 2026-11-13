/** Les quatre réponses de l'écran (EXT-71), une phrase chacune ; espace insécable avant « ? ». */
const ANSWERS = [
  {
    question: "Pourquoi cet écran\u00a0?",
    answer: "Tous les analystes comparent les banques avec les mêmes scénarios et seuils.",
  },
  {
    question: "Comment\u00a0?",
    answer: "Un scénario fixe l'écart de chaque variable ; un seuil, l'orange et le rouge.",
  },
  {
    question: "Ce qu'il change",
    answer: "Un scénario publié sert à tous ; un seuil colore tous les résultats.",
  },
  {
    question: "D'où vient chaque valeur\u00a0?",
    answer: "Chaque seuil cite sa règle BCT ou son repère ; chaque scénario, ses sources.",
  },
] as const;

/**
 * Ce que fait l'écran « Scénarios de stress et seuils », en quatre réponses courtes (EXT-71) : le
 * détail de chaque valeur est dans les tableaux, à côté de la valeur.
 */
export function ScenariosAndThresholdsGuide() {
  return (
    <section aria-label="Comprendre cet écran">
      <dl className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
        {ANSWERS.map(({ question, answer }) => (
          <div key={question} className="flex flex-col gap-1 border-t border-border pt-3">
            <dt className="font-medium text-text">{question}</dt>
            <dd className="text-sm text-text-muted">{answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
