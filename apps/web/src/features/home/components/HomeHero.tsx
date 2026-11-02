import { ArrowRight } from "lucide-react";
import { lazy, Suspense } from "react";

import { useSession } from "@/features/auth/hooks/useSession";
import { formatPlainNumber } from "@/shared/i18n/format";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { MaskReveal } from "@/shared/ui/motion/MaskReveal";

import { usePublicFigures } from "../hooks/usePublicFacts";

// La planète (d3-geo et les contours du monde) arrive après le texte : un fond, hors du flux de la
// page, qui ne retarde pas le premier affichage (refonte 2, étape 2f)
const PlanetBackdrop = lazy(async () => ({
  default: (await import("@/features/markets/components/PlanetBackdrop")).PlanetBackdrop,
}));

/**
 * L'ouverture de la page d'accueil (refonte 2) : une phrase, les vrais chiffres de la plateforme
 * (comptés par le serveur), l'inscription gratuite, et la planète des marchés en fond vivant.
 */
export function HomeHero() {
  const status = useSession();
  const { figures } = usePublicFigures();
  const facts = [
    { value: figures?.instruments, label: "instruments" },
    { value: figures?.places, label: "places de cotation" },
    { value: figures?.officialSources, label: "sources officielles" },
  ];
  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden border-b border-border"
    >
      <div className="absolute inset-x-0 top-0 -z-10 flex justify-end opacity-70 [mask-image:linear-gradient(to_bottom,black_55%,transparent)] md:opacity-90">
        <div className="w-full max-w-4xl translate-x-[12%] md:translate-x-[18%]">
          <Suspense fallback={null}>
            <PlanetBackdrop />
          </Suspense>
        </div>
      </div>
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,var(--bg)_30%,color-mix(in_oklab,var(--bg)_40%,transparent)_75%)]" />
      <div className="mx-auto max-w-6xl px-4 pt-16 pb-14 md:px-6 md:pt-24 md:pb-20">
        <p className="font-numeric text-xs tracking-widest text-accent-text uppercase">
          Simulateur pédagogique de salle de marché
        </p>
        <MaskReveal
          as="h1"
          id="hero-title"
          text="La salle de marché, en direct."
          isImmediate
          className="mt-4 max-w-3xl font-display text-[clamp(2.75rem,7vw,5.5rem)] leading-[0.98] font-bold tracking-tight text-balance"
        />
        <p className="mt-5 max-w-2xl text-lg text-text-muted">
          Négociez des actions, des obligations, des matières premières et des devises avec de
          l'argent virtuel, aux cours réels quand une source publique les donne. Mesurez votre
          risque, testez vos stratégies, apprenez pas à pas.
        </p>
        {/* Le chiffre au-dessus de son libellé : quand il arrive, sa largeur ne pousse rien */}
        <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3">
          {facts.map((fact) => (
            <div key={fact.label} className="flex flex-col-reverse">
              <dt className="text-sm text-text-muted">{fact.label}</dt>
              {/* Large de cinq chiffres (« 1 082 ») avant comme après l'arrivée du nombre : les
                  chiffres voisins ne bougent pas (NFR-01) */}
              <dd className="min-w-[5ch] font-numeric text-2xl leading-tight tabular-nums">
                {fact.value === undefined ? "—" : formatPlainNumber(fact.value)}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3">
          {status === "authenticated" ? (
            <ButtonLink to="/dashboard" icon={<ArrowRight aria-hidden="true" className="size-4" />}>
              Ouvrir le simulateur
            </ButtonLink>
          ) : (
            <div className="flex flex-col gap-1">
              <ButtonLink
                to="/register"
                icon={<ArrowRight aria-hidden="true" className="size-4" />}
              >
                Commencer gratuitement
              </ButtonLink>
              <span className="text-xs text-text-muted">0 €, sans carte bancaire</span>
            </div>
          )}
          <ButtonLink to="/discover" variant="ghost">
            Découvrir comment ça marche
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
