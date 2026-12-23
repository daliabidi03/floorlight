import { Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/shared/ui/Button";

import { shownCode } from "../utils/private-competition-form";

type CopyState = "IDLE" | "COPIED" | "FAILED";

const COPY_TEXT: Record<CopyState, string> = {
  IDLE: "",
  COPIED: "Code copié",
  FAILED: "Copie refusée : recopiez le code.",
};

/** Le code d'un concours privé, à partager avec ses amis (EXT-244). */
export function JoinCode({ code }: { code: string }) {
  const [state, setState] = useState<CopyState>("IDLE");
  const copy = () => {
    navigator.clipboard.writeText(shownCode(code)).then(
      () => {
        setState("COPIED");
      },
      () => {
        setState("FAILED");
      },
    );
  };
  return (
    <p className="flex flex-wrap items-center gap-3 text-sm text-text">
      <span>
        Code à partager : <strong className="font-numeric text-base">{shownCode(code)}</strong>
      </span>
      <Button variant="ghost" size="sm" icon={<Copy size={16} aria-hidden="true" />} onClick={copy}>
        Copier le code
      </Button>
      <span role="status" className="text-text-muted">
        {COPY_TEXT[state]}
      </span>
    </p>
  );
}
