import { Scale } from "lucide-react";

/**
 * « Hypothèse à valider par l'encadrant » (EXT-17) : un chiffre choisi par l'équipe, pas un fait.
 * Le texte vient de l'API, pour que l'écran et le service disent la même chose.
 */
export function AssumptionMention({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-2 text-sm font-medium text-warning-text">
      <Scale size={16} aria-hidden="true" />
      {text}
    </p>
  );
}
