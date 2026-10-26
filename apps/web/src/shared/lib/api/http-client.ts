import { readCorrelationId } from "./correlation-id";

/**
 * Client HTTP utilisé par le code généré par orval (jamais appelé directement par les écrans).
 * Les URL sont relatives : le navigateur appelle la même origine, relayée vers le gateway
 * (proxy Vite en développement, Nginx dans le conteneur web).
 */

export class ApiError<Body = unknown> extends Error {
  readonly status: number;
  readonly body: Body;
  readonly correlationId: string | null;

  constructor(status: number, body: Body, correlationId: string | null) {
    super(`La requête a échoué (HTTP ${status})`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.correlationId = correlationId;
  }
}

/** Type d'erreur des hooks générés : orval le lit ici (ex. ApiError<HealthResponse> pour un 503). */
export type ErrorType<Body> = ApiError<Body>;

function isJson(response: Response): boolean {
  return (response.headers.get("Content-Type") ?? "").includes("json");
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === "") {
    return undefined;
  }
  return isJson(response) ? (JSON.parse(text) as unknown) : text;
}

/**
 * Signature imposée par orval : renvoie { data, status, headers }. Lève ApiError si le statut est
 * une erreur (≥ 400), ou si une réponse avec contenu n'est pas du JSON (ex. une page HTML renvoyée
 * par erreur) : l'écran affiche alors un état d'erreur plutôt que des données incohérentes.
 */
export async function httpClient<T>(url: string, options: RequestInit): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  const response = await fetch(url, { ...options, headers, credentials: "include" });
  const body = await readBody(response);
  const isUnexpectedContent = body !== undefined && !isJson(response);
  if (!response.ok || isUnexpectedContent) {
    throw new ApiError(response.status, body, readCorrelationId(response.headers));
  }
  return { data: body, status: response.status, headers: response.headers } as T;
}
