import { useSessionStore } from "../session-store";
import { readCorrelationId } from "./correlation-id";
import { refreshAccessToken } from "./session-refresh";
import { pageOriginHeaders } from "../page-origin";

/**
 * Client HTTP utilisé par le code généré par orval (jamais appelé directement par les écrans).
 * Les URL sont relatives : le navigateur appelle la même origine, relayée vers le gateway
 * (proxy Vite en développement, Nginx dans le conteneur web).
 *
 * Il ajoute le jeton d'accès de la session ; s'il a expiré (401), il le renouvelle une fois et
 * rejoue la requête. Les routes d'authentification ne reçoivent jamais de jeton (ADR-005 §6).
 */

const AUTHENTICATION_ROUTES = "/api/v1/auth/";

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
function send(url: string, options: RequestInit, accessToken: string | null): Promise<Response> {
  const headers = new Headers(options.headers);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (accessToken !== null) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }
  // L'adresse de la page (site local ou tunnel) : les liens d'un e-mail demandé ici y mènent,
  // si le serveur la permet (ADR-075)
  for (const [name, value] of Object.entries(pageOriginHeaders())) {
    if (!headers.has(name)) {
      headers.set(name, value);
    }
  }
  return fetch(url, { ...options, headers, credentials: "include" });
}

async function sendWithSession(url: string, options: RequestInit): Promise<Response> {
  if (url.startsWith(AUTHENTICATION_ROUTES)) {
    return send(url, options, null);
  }
  const accessToken = useSessionStore.getState().accessToken;
  const response = await send(url, options, accessToken);
  if (response.status !== 401 || accessToken === null) {
    return response;
  }
  // Jeton expiré (15 minutes) : un seul renouvellement, puis une seule nouvelle tentative.
  const renewedToken = await refreshAccessToken();
  return renewedToken === null ? response : send(url, options, renewedToken);
}

export async function httpClient<T>(url: string, options: RequestInit): Promise<T> {
  const response = await sendWithSession(url, options);
  const body = await readBody(response);
  const isUnexpectedContent = body !== undefined && !isJson(response);
  if (!response.ok || isUnexpectedContent) {
    throw new ApiError(response.status, body, readCorrelationId(response.headers));
  }
  return { data: body, status: response.status, headers: response.headers } as T;
}

/**
 * Un fichier à télécharger (ex. rapport PDF d'un backtest) : même session et même renouvellement
 * du jeton que le code généré, mais le contenu reste un fichier. Lève ApiError pour un statut
 * d'erreur, ou si le serveur renvoie autre chose que le type demandé.
 */
export async function fetchFile(url: string, mediaType: string): Promise<Blob> {
  const response = await sendWithSession(url, { method: "GET", headers: { Accept: mediaType } });
  const contentType = response.headers.get("Content-Type") ?? "";
  if (!response.ok || !contentType.startsWith(mediaType)) {
    throw new ApiError(
      response.status,
      await readBody(response),
      readCorrelationId(response.headers),
    );
  }
  return response.blob();
}
