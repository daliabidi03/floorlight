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
/** « No static resource api/v1/… » : le message anglais de Spring pour une adresse inconnue. */
const TECHNICAL_DETAIL = /^No (static resource|endpoint) /;
const TIMEOUT = 504;
const TOO_MANY_REQUESTS = 429;
const UNAVAILABLE_STATUSES = new Set([502, 503]);
const SERVER_ERROR = 500;

/**
 * Quand le serveur n'explique pas son erreur : sa cause en français simple, jamais un code HTTP
 * (EXT-241, V-17 ; « La requête a échoué (code 504) » se lisait sous charge).
 */
function messageOfStatus(status: number): string {
  if (status === TIMEOUT) {
    return "Le service a mis trop de temps à répondre. Réessayez dans un instant.";
  }
  if (UNAVAILABLE_STATUSES.has(status)) {
    return "Le service est momentanément indisponible. Réessayez dans un instant.";
  }
  if (status === TOO_MANY_REQUESTS) {
    return "Trop de demandes à la fois. Patientez quelques secondes, puis réessayez.";
  }
  if (status >= SERVER_ERROR) {
    return "Une erreur est survenue de notre côté. Réessayez dans un instant.";
  }
  return "Cette demande n'a pas abouti. Réessayez ; si cela continue, rechargez la page.";
}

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
  const written = isRecord(body) ? stringOf(body.detail) : null;
  // Une phrase technique du serveur (une route absente) ne se montre pas à l'écran
  const detail = written !== null && TECHNICAL_DETAIL.test(written) ? null : written;
  const violations = isRecord(body) && Array.isArray(body.violations) ? body.violations : [];
  return {
    status: error.status,
    code: isRecord(body) ? stringOf(body.code) : null,
    detail: detail ?? messageOfStatus(error.status),
    violations: violations.filter(
      (violation): violation is string => typeof violation === "string",
    ),
    fieldErrors: isRecord(body) ? fieldErrorsOf(body.errors) : {},
    correlationId: error.correlationId,
  };
}
