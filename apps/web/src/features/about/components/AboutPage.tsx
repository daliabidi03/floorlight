import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";

import { BUILT_BY } from "@/shared/lib/authorship";
import { ARCHIVE_IMAGES, archiveImageUrl } from "@/shared/lib/archive-images";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { SectionNav } from "@/shared/ui/SectionNav";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePlatformInfo } from "../hooks/usePlatformInfo";
import { TechnologiesSection } from "./TechnologiesSection";

const ENVIRONMENT_LABELS: Record<string, string> = {
  development: "développement",
  test: "test",
  production: "production",
};

/** Les personnes du projet (EXT-92) : l'auteur et ses deux encadrants. Aucune photo inventée. */
const PEOPLE: { name: string; role: string; initials: string }[] = [
  { name: "Mouhamed Ali ABIDI", role: "Auteur, élève ingénieur", initials: "MA" },
  { name: "Mme Shema Essaddi", role: "Encadrante", initials: "SE" },
  { name: "M. Mustapha Trabelsi", role: "Encadrant", initials: "MT" },
];

const SECTIONS = [
  { id: "le-projet", title: "Le projet" },
  { id: "les-personnes", title: "Les personnes" },
  { id: "technologies", title: "Les technologies" },
] as const;

/** Le site officiel de l'école (consulté le 13/11/2026). */
const ESPRIT_URL = "https://esprit.tn";
const SCHOOL_IMAGE = "souk-de-tunis";

function PlatformVersion() {
  const { info, isLoading, hasError, correlationId, retry } = usePlatformInfo();
  if (isLoading) {
    return (
      // Trois lignes, comme la réponse : rien ne bouge quand elle arrive
      <div aria-busy="true" className="flex flex-col gap-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-5 w-56" />
        <Skeleton className="h-5 w-48" />
      </div>
    );
  }
  if (hasError || info === null) {
    return (
      <ErrorState
        message="Le cœur de la plateforme (core-api) ne répond pas. Vérifiez qu'elle est démarrée avec « task up », puis réessayez."
        correlationId={correlationId}
        onRetry={retry}
      />
    );
  }
  return (
    // Lignes de 20 px (leading-5), la hauteur des squelettes qu'elles remplacent
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm leading-5">
      <dt className="text-text-muted">Plateforme</dt>
      <dd>{info.name}</dd>
      <dt className="text-text-muted">Version</dt>
      <dd className="font-numeric">{info.version}</dd>
      <dt className="text-text-muted">Environnement</dt>
      <dd>{ENVIRONMENT_LABELS[info.environment] ?? info.environment}</dd>
    </dl>
  );
}

/** Une section de la page : un titre de niveau 2 et son contenu. */
function AboutSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-5">
      <h2 id={id} className="font-display text-2xl font-bold md:text-3xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * À propos (EXT-97) : le projet et son nom, les personnes (l'auteur et ses encadrants), l'école,
 * les technologies (avec l'architecture en direct et le design system), la version. Les publics
 * sont sur « Découvrir », les sources sur « Sources et méthodologie » : rien n'est répété. Rien
 * n'y est inventé : ni partenaire, ni client, ni chiffre.
 */
export function AboutPage() {
  return (
    <div className="public-frame flex flex-col gap-16 py-10 md:py-14">
      <PageHeader
        title="À propos de Floorlight"
        description="Une salle de marché simulée, sur le web, pour apprendre sans risquer d'argent réel."
      />

      <SectionNav label="Sommaire d'À propos" sections={SECTIONS} topClassName="top-16" />

      <AboutSection id="le-projet" title="Le projet">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-center">
          <div className="flex flex-col gap-4 text-lg">
            <p>
              <i lang="en">Trading floor</i>, la salle de marché ; <i lang="en">light</i>, la
              lumière. Rendre la finance de marché compréhensible.
            </p>
            <p className="text-text-muted">
              Le projet intégré de l'option Fintech d'ESPRIT, école d'ingénieurs à El Ghazala
              (Tunisie), année 2026-2027.
            </p>
            <a
              href={ESPRIT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 w-fit items-center gap-1 text-base text-accent-text hover:underline"
            >
              Le site d'ESPRIT
              <ArrowUpRight aria-hidden="true" className="size-4" />
              <span className="sr-only"> (nouvel onglet)</span>
            </a>
          </div>
          <img
            src={archiveImageUrl(SCHOOL_IMAGE, 720)}
            alt={ARCHIVE_IMAGES[SCHOOL_IMAGE].alt}
            width={720}
            height={540}
            loading="lazy"
            decoding="async"
            className="archive-image aspect-[4/3] w-full rounded-card object-cover"
          />
        </div>
      </AboutSection>

      <AboutSection id="les-personnes" title="Les personnes">
        <p className="max-w-3xl">{BUILT_BY}</p>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {PEOPLE.map((person) => (
            <li key={person.name} className="flex items-center gap-4 border-t border-border pt-4">
              <span
                aria-hidden="true"
                className="inline-flex size-14 shrink-0 items-center justify-center rounded-field border border-border font-display text-xl"
              >
                {person.initials}
              </span>
              <span className="flex flex-col">
                <span className="font-semibold">{person.name}</span>
                <span className="text-sm text-text-muted">{person.role}</span>
              </span>
            </li>
          ))}
        </ul>
      </AboutSection>

      <TechnologiesSection />

      <Card title="Version">
        <PlatformVersion />
      </Card>
    </div>
  );
}
