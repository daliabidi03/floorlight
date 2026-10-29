import { ArrowRight, BrainCircuit, GraduationCap, Landmark, ShieldCheck } from "lucide-react";

import { MarketsPlanet } from "@/features/markets/components/MarketsPlanet";
import { ButtonLink } from "@/shared/ui/ButtonLink";

const PILLARS = [
  {
    Icon: ArrowRight,
    title: "Trader sans risque réel",
    text: "Actions, obligations, matières premières et devises, sur plusieurs places de cotation, avec un portefeuille virtuel.",
  },
  {
    Icon: ShieldCheck,
    title: "Comprendre le risque avant d'agir",
    text: "Avant chaque ordre, un feu de risque explique en français simple ce que l'ordre change à votre portefeuille.",
  },
  {
    Icon: GraduationCap,
    title: "Apprendre en pratiquant",
    text: "Chaque notion de l'Académie se pratique dans le simulateur, chaque mécanisme du simulateur renvoie à sa leçon.",
  },
  {
    Icon: BrainCircuit,
    title: "Voir l'IA travailler, et comprendre pourquoi",
    text: "Prédictions, agent de trading et analyse des sentiments, toujours avec leur incertitude et leur explication.",
  },
  {
    Icon: Landmark,
    title: "Mettre des banques à l'épreuve",
    text: "Stress tests de banques conventionnelles et islamiques, et un laboratoire d'actuariat.",
  },
];

/** Page d'accueil publique de Floorlight. */
export function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 md:px-6">
      <section className="max-w-3xl">
        <p className="font-numeric text-sm tracking-widest text-accent-text uppercase">
          Simulateur de salle de marché
        </p>
        <h1 className="mt-4 text-3xl leading-tight font-bold">Floorlight</h1>
        <p className="mt-4 font-display text-xl text-text">La salle de marché, éclairée.</p>
        <p className="mt-4 text-lg text-text-muted">
          Une plateforme pédagogique pour comprendre et pratiquer le trading, l'investissement et la
          gestion du risque, avec des outils d'intelligence artificielle qui expliquent leurs
          résultats.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink to="/dashboard" icon={<ArrowRight size={18} aria-hidden="true" />}>
            Ouvrir le simulateur
          </ButtonLink>
          <ButtonLink to="/design" variant="secondary">
            Voir le design system
          </ButtonLink>
        </div>
      </section>

      <section aria-labelledby="planet-title" className="mt-16">
        <p className="font-numeric text-xs tracking-widest text-accent-text uppercase">En direct</p>
        <h2 id="planet-title" className="mt-2 text-xl">
          La planète des marchés
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-text-muted">
          Chaque place de cotation s'allume à son ouverture et s'éteint à sa clôture, à l'heure
          réelle ; la nuit avance avec le soleil. Survolez une ville, ou choisissez-la dans la
          liste, pour voir son heure locale et son état.
        </p>
        <div className="mt-6">
          <MarketsPlanet variant="full" />
        </div>
      </section>

      <section aria-labelledby="pillars-title" className="mt-20">
        <h2 id="pillars-title" className="text-xl">
          Ce que vous pourrez faire
        </h2>
        <ul className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-2">
          {PILLARS.map(({ Icon, title, text }) => (
            <li key={title} className="flex gap-4 border-l-2 border-accent pl-4">
              <Icon size={22} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
              <div>
                <h3 className="text-base">{title}</h3>
                <p className="mt-1 text-sm text-text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-16 text-sm text-text-muted">
        Les écrans arrivent phase par phase ; chaque écran prévu indique déjà ce qu'il fera et
        quand.
      </p>
    </div>
  );
}
