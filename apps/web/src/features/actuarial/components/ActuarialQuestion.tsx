import type { ReactNode } from "react";

/**
 * La question à laquelle répond un onglet de l'actuariat, en mots simples, au-dessus de son
 * contenu (EXT-250) : le nom de métier reste sur l'onglet.
 */
export function ActuarialQuestion({
  question,
  children,
}: {
  question: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-base font-medium text-text">{question}</p>
      {children}
    </div>
  );
}
