/**
 * Ce que les pages de l'Intelligence Lab sont, et ne sont pas (§ 5.A de la demande EXT-235). Dans
 * l'information de l'en-tête depuis l'audit du 23/12/2026 : la barre d'avertissement, tout en haut,
 * le dit déjà sur chaque écran.
 */
export function LabDisclaimer() {
  return (
    <span className="mt-2 block">
      Simulation : capital virtuel, aucune exécution réelle. Aide à la décision et à l'analyse, pas
      un ordre de trading.
    </span>
  );
}
