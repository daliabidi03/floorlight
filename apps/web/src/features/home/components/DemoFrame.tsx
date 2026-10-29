import type { ReactNode } from "react";

interface DemoFrameProps {
  /** Ce que montre la démonstration, en quelques mots (titre du cadre). */
  label: string;
  /** Badge de données (« Simulé »…), à droite du titre. */
  badge?: ReactNode;
  /** L'alternative textuelle : ce que montre la démonstration, en mots et avec ses chiffres. */
  inWords: ReactNode;
  children: ReactNode;
}

/**
 * Le cadre d'une démonstration en direct (ADR-015 D1, D8) : un titre, la démonstration, et sous
 * elle son alternative textuelle, lisible par tous (« En mots »).
 */
export function DemoFrame({ label, badge, inWords, children }: DemoFrameProps) {
  return (
    <figure className="rounded-card border border-border bg-surface-1">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
        <p className="font-numeric text-xs tracking-widest text-text-muted uppercase">{label}</p>
        {badge}
      </div>
      <div className="p-5">{children}</div>
      <figcaption className="border-t border-border px-5 py-3 text-sm text-text-muted">
        <span className="font-semibold text-text">En mots : </span>
        {inWords}
      </figcaption>
    </figure>
  );
}
