/**
 * Le bandeau de l'Intelligence Lab (§ 5.A de la demande EXT-235, repris partout par EXT-243) : ce
 * que ses pages sont, et ne sont pas, sur une ligne, sous leur en-tête. Le même texte sur l'Agent IA,
 * Mes analyses et la Structuration.
 */
export function LabDisclaimer() {
  return (
    <p className="flex w-full max-w-none flex-wrap items-center gap-x-2 gap-y-1 rounded-field border border-border bg-surface-1 px-4 py-2.5 text-sm text-text-muted">
      <span className="font-medium text-text">
        Simulation : capital virtuel, aucune exécution réelle.
      </span>
      <span>Aide à la décision et à l'analyse — ne constitue pas un ordre de trading.</span>
    </p>
  );
}
