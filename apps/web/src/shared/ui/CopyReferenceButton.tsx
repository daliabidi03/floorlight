import { Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "./Button";

/**
 * La référence d'une requête en échec, pour le support (retrouver ses journaux) : copiée d'un clic,
 * jamais affichée (EXT-241, V-18 : un identifiant technique ne se montre pas à l'utilisateur).
 */
export function CopyReferenceButton({ reference }: { reference: string }) {
  const [isCopied, setIsCopied] = useState(false);
  return (
    <span className="inline-flex items-center gap-2 text-xs text-text-muted">
      <Button
        variant="ghost"
        size="sm"
        icon={<Copy size={14} aria-hidden="true" />}
        onClick={() => {
          void navigator.clipboard.writeText(reference).then(() => {
            setIsCopied(true);
          });
        }}
      >
        Copier la référence pour le support
      </Button>
      <span role="status">{isCopied ? "Référence copiée" : ""}</span>
    </span>
  );
}
