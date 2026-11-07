import { DiscoverActions } from "./DiscoverActions";

/** L'appel à l'action (EXT-21) : la nuit de l'accueil revient, dans les deux thèmes. */
export function DiscoverClosing() {
  return (
    <section
      aria-labelledby="commencer"
      data-theme="dark"
      className="home-closing relative isolate overflow-hidden text-text"
    >
      <div className="mx-auto flex max-w-[1500px] flex-col items-start gap-6 px-4 py-20 md:px-8 md:py-28">
        <h2
          id="commencer"
          className="max-w-[18ch] font-display text-[clamp(2.4rem,5.4vw,4.75rem)] leading-[1.03] font-extralight tracking-[-0.04em] text-balance"
        >
          Votre premier ordre vous attend
        </h2>
        <p className="max-w-2xl text-lg">
          Un compte gratuit, un portefeuille virtuel, et aucun euro en jeu.
        </p>
        <DiscoverActions />
      </div>
    </section>
  );
}
