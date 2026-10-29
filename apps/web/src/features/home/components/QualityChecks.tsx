import { Accessibility, Braces, FlaskConical, Route, ScanLine } from "lucide-react";

const CHECKS = [
  { Icon: ScanLine, text: "Linters et formatage : ESLint, Prettier, Ruff, Spotless" },
  { Icon: Braces, text: "Typage strict : TypeScript sans any, mypy" },
  {
    Icon: FlaskConical,
    text: "Tests unitaires et d'intégration sur de vraies bases : JUnit, pytest, Vitest, Testcontainers",
  },
  { Icon: Route, text: "Parcours réels sur la plateforme démarrée : Playwright, dans la CI" },
  { Icon: Accessibility, text: "Accessibilité vérifiée par axe, dans les deux thèmes" },
];

/** Ce qui vérifie chaque commit avant qu'il n'entre (règles d'or 3, 12 et 16). */
export function QualityChecks() {
  return (
    <ol aria-label="Vérifications de chaque commit" className="flex flex-col gap-2">
      {CHECKS.map(({ Icon, text }) => (
        <li key={text} className="flex items-start gap-3 text-sm">
          <Icon size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
          <span>{text}</span>
        </li>
      ))}
    </ol>
  );
}
