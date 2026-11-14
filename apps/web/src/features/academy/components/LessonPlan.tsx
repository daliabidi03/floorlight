import { SectionNav } from "@/shared/ui/SectionNav";

/** Une étape du plan de la leçon : son titre et l'ancre où elle commence. */
export interface PlanStep {
  title: string;
  anchor: string;
}

/**
 * Le plan de la leçon, pas à pas (EXT-81) : l'essentiel, chaque section, le schéma à manipuler, le
 * quiz, puis la pratique. Chaque étape est un lien vers sa place dans la page. Collé en haut
 * pendant la lecture, il montre l'étape en cours (EXT-109, EXT-112).
 */
export function LessonPlan({ steps }: { steps: PlanStep[] }) {
  return (
    <SectionNav
      label="Le plan de la leçon"
      sections={steps.map((step) => ({ id: step.anchor, title: step.title }))}
      isNumbered
    />
  );
}
