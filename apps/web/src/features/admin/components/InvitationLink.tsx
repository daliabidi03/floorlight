import { Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/shared/ui/Button";
import { Notice } from "@/shared/ui/Notice";

/** Lien d'invitation à remettre à la main : le site n'a pas de messagerie (SEC-01). */
export function InvitationLink({ link }: { link: string }) {
  const [isCopied, setIsCopied] = useState(false);
  return (
    <Notice tone="info" title="Aucun e-mail ne part : transmettez ce lien">
      <p>Valable 72 heures, une seule fois. Remettez-le uniquement à la personne invitée.</p>
      <p className="mt-2 font-numeric text-xs break-all select-all">{link}</p>
      <div className="mt-3 flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          icon={<Copy size={14} aria-hidden="true" />}
          onClick={() => {
            void navigator.clipboard.writeText(link).then(() => {
              setIsCopied(true);
            });
          }}
        >
          Copier le lien
        </Button>
        <span role="status" className="text-xs">
          {isCopied ? "Lien copié" : ""}
        </span>
      </div>
    </Notice>
  );
}
