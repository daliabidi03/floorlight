/**
 * Premier affichage, pendant le chargement de l'écran demandé (React Router : « HydrateFallback »).
 * Sans lui, ouvrir directement une adresse comme /markets laisserait l'écran vide un instant.
 */
export function PageLoading() {
  return (
    <div
      aria-busy="true"
      className="flex min-h-screen items-center justify-center bg-bg text-text-muted"
    >
      <p role="status">Chargement de Floorlight…</p>
    </div>
  );
}
