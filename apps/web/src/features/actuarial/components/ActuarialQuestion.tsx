import type { ReactNode } from "react";

/**
 * La question à laquelle répond un onglet de l'actuariat, en mots simples, au-dessus de son
 * contenu (EXT-250) : le nom de métier reste sur l'onglet.
 */
export function ActuarialQuestion({
  question,
  reading,
  children,
}: {
  question: string;
  /** Une phrase de tous les jours sur les chiffres de l'onglet. */
  reading: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-base font-medium text-text">{question}</p>
        <p className="text-sm text-text-muted">{reading}</p>
      </div>
      {children}
    </div>
  );
}
