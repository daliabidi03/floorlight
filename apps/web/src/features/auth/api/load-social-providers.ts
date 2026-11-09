import { listOidcProviders, type OidcProviderResponse } from "@/shared/lib/api/generated/core-api";

/** Au-delà, la page s'affiche sans attendre : la liste arrivera par la requête de l'écran. */
const MAX_WAIT_MS = 1_500;

/**
 * Chargeur des pages de connexion et d'inscription (EXT-50) : la liste des fournisseurs est lue
 * avant le premier affichage, pour que leurs boutons ne décalent pas la page en arrivant (CLS).
 * `null` si elle n'est pas là à temps ou si la lecture échoue : l'écran la redemande.
 */
export async function loadSocialProviders(): Promise<OidcProviderResponse[] | null> {
  const providers = listOidcProviders()
    .then((response) => response.data)
    .catch(() => null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      resolve(null);
    }, MAX_WAIT_MS);
  });
  return Promise.race([providers, late]).finally(() => {
    clearTimeout(timer);
  });
}
