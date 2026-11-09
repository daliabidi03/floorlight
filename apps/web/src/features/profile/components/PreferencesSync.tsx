import { usePreferencesSync } from "../hooks/usePreferencesSync";

/**
 * Les préférences (thème, devise, fuseau) se synchronisent avec le profil une seule fois pour toute
 * la session, à la racine de l'application : dans un cadre remonté à chaque changement de page, le
 * profil d'avant un choix était réappliqué (EXT-46, 09/11/2026), et un choix fait sur une page
 * publique n'était pas enregistré.
 */
export function PreferencesSync() {
  usePreferencesSync();
  return null;
}
