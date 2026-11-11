/** Les quatre réponses de l'écran (EXT-71), une phrase chacune ; espace insécable avant « ? ». */
const ANSWERS = [
  {
    question: "Pourquoi cet écran\u00a0?",
    answer:
      "Pour comparer des banques, tous les analystes doivent utiliser les mêmes scénarios et les mêmes lignes rouges.",
  },
  {
    question: "Comment\u00a0?",
    answer:
      "Un scénario fixe, année par année, l'écart de chaque variable : taux, croissance, chômage, marchés. Un seuil fixe où commencent l'orange et le rouge d'un indicateur.",
  },
  {
    question: "Ce qu'il change",
    answer:
      "Un scénario publié entre dans la liste de chaque analyste. Un seuil colore tous les résultats ; le rouge de la solvabilité fixe aussi le capital à lever.",
  },
  {
    question: "D'où vient chaque valeur\u00a0?",
    answer:
      "Chaque seuil dit s'il vient d'une règle de la BCT ou d'un repère de lecture ; chaque scénario dit d'où viennent ses chiffres.",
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
