/** Une étape du plan de la leçon : son titre et l'ancre où elle commence. */
export interface PlanStep {
  title: string;
  anchor: string;
}

/**
 * Le plan de la leçon, pas à pas (EXT-81) : l'essentiel, chaque section, le schéma à manipuler, le
 * quiz, puis la pratique. Chaque étape est un lien vers sa place dans la page.
 */
export function LessonPlan({ steps }: { steps: PlanStep[] }) {
  return (
    <nav aria-label="Le plan de la leçon" className="flex flex-col gap-2">
      <h2 className="text-base font-semibold text-text">Votre parcours dans cette leçon</h2>
      <ol className="flex flex-wrap items-center gap-2 text-sm">
        {steps.map((step, index) => (
          <li key={step.anchor}>
            <a
              href={`#${step.anchor}`}
              className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-text hover:border-accent hover:text-accent-text"
            >
              <span className="font-numeric text-xs text-text-muted">{String(index + 1)}</span>
              {step.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
