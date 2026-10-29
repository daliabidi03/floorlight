/**
 * Écran d'attente de la session, sur toute la hauteur : rien de l'application n'est dessiné avant
 * que l'on sache qui est connecté, pour qu'aucun élément ne bouge ensuite.
 */
export function SessionPending({ message }: { message: string }) {
  return (
    <div
      aria-busy="true"
      className="flex min-h-screen items-center justify-center bg-bg text-text-muted"
    >
      <p role="status">{message}</p>
    </div>
  );
}
