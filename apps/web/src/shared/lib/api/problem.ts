import { ApiError } from "./http-client";

/**
 * Lecture des erreurs de l'API au format Problem Details (RFC 9457, ADR-005 §6) : un message en
 * français, un code stable, et le détail des champs ou des règles en cause.
 */
export interface ProblemDetails {
  status: number;
  code: string | null;
  detail: string;
  /** Règles enfreintes (ex. politique de mot de passe). */
  violations: string[];
  /** Champs invalides : nom du champ → message. */
  fieldErrors: Record<string, string>;
  correlationId: string | null;
}

const UNREACHABLE_MESSAGE =
  "La plateforme ne répond pas. Vérifiez votre connexion, puis réessayez dans un instant.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function stringOf(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function fieldErrorsOf(errors: unknown): Record<string, string> {
  if (!Array.isArray(errors)) {
    return {};
  }
  const fieldErrors: Record<string, string> = {};
  for (const error of errors) {
    if (isRecord(error)) {
      const field = stringOf(error.field);
      const message = stringOf(error.message);
      if (field !== null && message !== null) {
        fieldErrors[field] = message;
      }
    }
  }
  return fieldErrors;
}

/** Transforme n'importe quelle erreur d'appel en un problème affichable. */
export function toProblem(error: unknown): ProblemDetails {
  if (!(error instanceof ApiError)) {
    return {
      status: 0,
      code: null,
      detail: UNREACHABLE_MESSAGE,
      violations: [],
      fieldErrors: {},
      correlationId: null,
    };
  }
  const body: unknown = error.body;
  const detail = isRecord(body) ? stringOf(body.detail) : null;
  const violations = isRecord(body) && Array.isArray(body.violations) ? body.violations : [];
  return {
    status: error.status,
    code: isRecord(body) ? stringOf(body.code) : null,
    detail: detail ?? `La requête a échoué (code ${String(error.status)}). Réessayez.`,
    violations: violations.filter(
      (violation): violation is string => typeof violation === "string",
    ),
    fieldErrors: isRecord(body) ? fieldErrorsOf(body.errors) : {},
    correlationId: error.correlationId,
  };
}
