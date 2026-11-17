import { canOpen } from "@/app/navigation";

import { useCurrentUser } from "./useCurrentUser";

/**
 * Vrai si le rôle de l'utilisateur ouvre cette adresse, selon la source unique des écrans
 * (`navigation.ts`, EXT-121) : un lien vers un écran fermé n'est pas montré. Le serveur vérifie
 * chaque appel de toute façon (SEC-02).
 */
export function useCanOpen(): (path: string) => boolean {
  const { hasPermission } = useCurrentUser();
  return (path) => canOpen(path, hasPermission);
}
