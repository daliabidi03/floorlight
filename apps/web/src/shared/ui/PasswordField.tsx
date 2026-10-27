import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

import { TextField, type TextFieldProps } from "./TextField";

/** Champ de mot de passe avec un bouton pour afficher ce qu'on a tapé (utile pour les longues phrases). */
export function PasswordField(props: Omit<TextFieldProps, "type">) {
  const [isVisible, setIsVisible] = useState(false);
  return (
    <div className="relative">
      <TextField {...props} type={isVisible ? "text" : "password"} className="[&_input]:pr-12" />
      <button
        type="button"
        aria-label={isVisible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        aria-pressed={isVisible}
        onClick={() => {
          setIsVisible((visible) => !visible);
        }}
        className="absolute top-7 right-1 inline-flex size-10 items-center justify-center rounded-field text-text-muted hover:text-text"
      >
        {isVisible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      </button>
    </div>
  );
}
