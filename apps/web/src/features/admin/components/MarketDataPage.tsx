import { NewsFeedsPanel } from "./NewsFeedsPanel";

/**
 * Données de marché et actualités (ADM-02) : les flux d'actualités que la plateforme lit, avec
 * l'état de leur dernière lecture. Chaque action est inscrite au journal d'audit.
 */
export function MarketDataPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <header>
        <h1 className="text-2xl">Données de marché et actualités</h1>
        <p className="mt-2 text-text-muted">
          D'où viennent les informations affichées sur la plateforme ; chaque changement est inscrit
          au journal d'audit.
        </p>
      </header>
      <NewsFeedsPanel />
    </div>
  );
}
