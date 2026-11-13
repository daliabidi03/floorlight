import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

import { TextField, type TextFieldProps } from "./TextField";

/**
 * Champ de mot de passe avec un bouton pour afficher ce qu'on a tapé (utile pour les longues
 * phrases). Le bouton est centré sur le champ, même quand le libellé passe sur deux lignes.
 */
export function PasswordField(props: Omit<TextFieldProps, "type" | "trailing">) {
  const [isVisible, setIsVisible] = useState(false);
  return (
    <TextField
      {...props}
      type={isVisible ? "text" : "password"}
      trailing={
        <button
          type="button"
          aria-label={isVisible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          aria-pressed={isVisible}
          onClick={() => {
            setIsVisible((visible) => !visible);
          }}
          className="inline-flex size-10 items-center justify-center rounded-field text-text-muted hover:text-text"
        >
          {isVisible ? (
            <EyeOff size={18} aria-hidden="true" />
          ) : (
            <Eye size={18} aria-hidden="true" />
          )}
        </button>
      }
    />
  );
}
