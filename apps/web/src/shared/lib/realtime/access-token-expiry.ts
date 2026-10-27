/**
 * Date d'expiration d'un jeton d'accès, lue dans le jeton lui-même (champ « exp »). Sert seulement à
 * prévoir son renouvellement : la signature, elle, n'est vérifiée que par le serveur.
 */
export function accessTokenExpiresAt(token: string): number | null {
  const payload = token.split(".")[1];
  if (payload === undefined) {
    return null;
  }
  try {
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const claims: unknown = JSON.parse(json);
    if (typeof claims === "object" && claims !== null && "exp" in claims) {
      const expiration = claims.exp;
      return typeof expiration === "number" ? expiration * 1000 : null;
    }
    return null;
  } catch {
    return null;
  }
}
