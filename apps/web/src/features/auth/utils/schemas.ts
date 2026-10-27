import { z } from "zod";

/**
 * Règles de saisie des formulaires d'authentification, reprises de l'API (ADR-005 §2). Le serveur
 * reste seul juge : il vérifie aussi la liste des mots de passe courants, le nom du service, etc.
 */

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;
export const DISPLAY_NAME_MAX_LENGTH = 40;
export const TOTP_CODE_LENGTH = 6;

export const PASSWORD_HINT =
  "12 caractères au moins. Une courte phrase est idéale, ex. « les cours montent au printemps ».";

export const emailSchema = z
  .string()
  .trim()
  .min(1, { error: "L'adresse e-mail est obligatoire." })
  .pipe(z.email({ error: "Adresse e-mail invalide." }));

export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, { error: `Au moins ${String(PASSWORD_MIN_LENGTH)} caractères.` })
  .max(PASSWORD_MAX_LENGTH, { error: `Au plus ${String(PASSWORD_MAX_LENGTH)} caractères.` });

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, { error: "Le pseudonyme est obligatoire." })
  .max(DISPLAY_NAME_MAX_LENGTH, {
    error: `Au plus ${String(DISPLAY_NAME_MAX_LENGTH)} caractères.`,
  });

export const totpCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, { error: "Le code contient 6 chiffres." });

/** Nouveau mot de passe saisi deux fois, pour éviter une faute de frappe invisible. */
export const passwordWithConfirmationSchema = z
  .object({ password: newPasswordSchema, confirmation: z.string() })
  .refine((values) => values.password === values.confirmation, {
    error: "Les deux mots de passe sont différents.",
    path: ["confirmation"],
  });

/**
 * Adresse de retour après la connexion : uniquement une page de Floorlight (« /… »), jamais une
 * adresse externe (« //site.example », « https://… ») vers laquelle un lien piégé redirigerait.
 */
export function safeRedirectPath(candidate: string | null, fallback = "/dashboard"): string {
  if (candidate === null || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return fallback;
  }
  return candidate;
}
