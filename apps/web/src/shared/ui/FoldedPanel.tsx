import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Un volet replié (EXT-113) : une explication à un clic, qui ne prend qu'une ligne tant qu'on ne
 * l'ouvre pas ; la page commence par l'essentiel. Natif (`details`), donc ouvert au clavier ;
 * la flèche tourne quand il s'ouvre.
 */
export function FoldedPanel({
  title,
  onOpen,
  children,
}: {
  title: string;
  /** Appelé à chaque ouverture : un contenu lourd peut attendre qu'on le demande. */
  onOpen?: () => void;
  children: ReactNode;
}) {
  return (
    <details
      className="group rounded-card border border-border bg-surface-1 px-5 py-3"
      onToggle={(event) => {
        if (event.currentTarget.open) onOpen?.();
      }}
    >
      <summary className="flex min-h-(--control-sm) cursor-pointer list-none items-center justify-between gap-3 text-text [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          size={18}
          aria-hidden="true"
          className="shrink-0 text-text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="pt-3 pb-2">{children}</div>
    </details>
  );
}
