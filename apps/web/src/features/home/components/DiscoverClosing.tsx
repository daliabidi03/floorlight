import { AccountActions } from "./AccountActions";

/**
 * La fin de « Découvrir » (B2) : après les sept chapitres, essayer avec de l'argent virtuel. Un
 * visiteur s'inscrit ou se connecte ; un client connecté ouvre le simulateur.
 */
export function DiscoverClosing() {
  return (
    <section
      aria-labelledby="essayer-title"
      className="mx-auto mt-16 mb-20 flex max-w-6xl flex-col items-start gap-4 px-4 md:px-6"
    >
      <h2
        id="essayer-title"
        className="font-display text-2xl font-light tracking-[-0.02em] md:text-3xl"
      >
        À vous de passer un ordre
      </h2>
      <p className="max-w-2xl text-text-muted">
        Un portefeuille d'argent virtuel, les cours réels quand une source publique les donne, le
        coût et le risque de chaque ordre connus avant l'envoi. Gratuit, sans carte bancaire.
      </p>
      <AccountActions />
    </section>
  );
}
