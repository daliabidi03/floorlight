import { Copy } from "lucide-react";
import { useState } from "react";

const SHOWN_CHARACTERS = 8;

/**
 * Un identifiant technique long, raccourci à ses 8 premiers caractères, avec un bouton qui copie
 * l'identifiant entier (EXT-242 : des UUID entiers emplissaient le journal d'audit).
 */
export function ShortIdentifier({ value, label }: { value: string; label: string }) {
  const [isCopied, setIsCopied] = useState(false);
  return (
    <span className="inline-flex items-center gap-1">
      <span className="font-numeric">{value.slice(0, SHOWN_CHARACTERS)}…</span>
      <button
        type="button"
        aria-label={`Copier l'identifiant complet : ${label}`}
        title="Copier"
        className="inline-flex size-6 items-center justify-center rounded-field text-text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
        onClick={() => {
          void navigator.clipboard.writeText(value).then(() => {
            setIsCopied(true);
          });
        }}
      >
        <Copy size={14} aria-hidden="true" />
      </button>
      <span role="status" className="sr-only">
        {isCopied ? "Identifiant copié" : ""}
      </span>
    </span>
  );
}
