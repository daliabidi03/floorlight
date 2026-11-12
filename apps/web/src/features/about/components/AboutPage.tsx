import { BookOpen, ExternalLink, Eye, Landmark, MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { useOfficialSources } from "@/features/home/hooks/useOfficialSources";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePlatformInfo } from "../hooks/usePlatformInfo";
import { PageHeader } from "@/shared/ui/PageHeader";

const ENVIRONMENT_LABELS: Record<string, string> = {
  development: "développement",
  test: "test",
  production: "production",
};

/** Pour qui : trois publics, une ligne chacun. */
const AUDIENCES = [
  { who: "Étudiants et curieux", what: "Comprendre une salle de marché." },
  { who: "Enseignants", what: "Leçons, quiz, concours, suivi des élèves." },
  { who: "Analystes", what: "Stress tests bancaires et actuariat." },
];

/** Les quatre valeurs de Floorlight, chacune avec ce qu'elle change concrètement à l'écran. */
const VALUES: { icon: ReactNode; title: string; text: string }[] = [
  {
    icon: <BookOpen size={18} aria-hidden="true" />,
    title: "Apprendre",
    text: "Une bulle « C'est quoi ? » sur chaque terme, une formule derrière chaque chiffre.",
  },
  {
    icon: <Eye size={18} aria-hidden="true" />,
    title: "Transparence",
    text: "Coût et risque d'un ordre connus avant l'envoi ; un journal vérifiable.",
  },
  {
    icon: <Landmark size={18} aria-hidden="true" />,
    title: "Données réelles et sourcées",
    text: "Sources publiques citées avec leur licence ; le simulé porte toujours son badge.",
  },
  {
    icon: <MapPin size={18} aria-hidden="true" />,
    title: "Ancrage tunisien",
    text: "Bourse de Tunis, TUNINDEX, dinar de la BCT, statistiques de l'INS, en français.",
  },
];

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

function OfficialSources() {
  const { sources, isLoading, hasError, retry } = useOfficialSources(true);
  if (isLoading) {
    return <Skeleton className="h-32 w-full" />;
  }
  if (hasError) {
    return (
      <ErrorState
        message="La liste des sources n'a pas pu être lue ; chaque écran cite toujours les siennes."
        onRetry={retry}
      />
    );
  }
  return (
    <ul className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      {sources.map((source) => (
        <li key={source.code} className="flex flex-col gap-0.5">
          {source.url === null ? (
            <span>{source.name}</span>
          ) : (
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-start gap-1 text-info-text underline-offset-4 hover:underline"
            >
              {source.name}
              <ExternalLink size={12} aria-hidden="true" className="mt-1 shrink-0" />
              <span className="sr-only"> (nouvel onglet)</span>
            </a>
          )}
          {/* Plus que le pied de page : les conditions d'utilisation de chaque source */}
          <span className="text-xs text-text-muted">{source.licence}</span>
        </li>
      ))}
    </ul>
  );
}

/** Une section de la page : un titre de niveau 2 et son contenu. */
function AboutSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * À propos (B2) : ce qu'est Floorlight et pour qui, pourquoi ce nom, sa mission et ses valeurs, qui
 * l'a construit, et les sources officielles de ses données. La technique est au chapitre « Sous le
 * capot » de la page « Découvrir ». Rien n'y est inventé : ni partenaire, ni client, ni chiffre.
 */
export function AboutPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10 px-4 py-10 md:px-6">
      <PageHeader
        title="À propos de Floorlight"
        description="Une salle de marché simulée, sur le web : on y apprend sans risquer d'argent réel. Les cours sont réels quand une source publique le permet ; avant chaque ordre, son coût et son risque s'affichent."
      />

      <AboutSection id="pour-qui" title="Pour qui ?">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {AUDIENCES.map((audience) => (
            <div key={audience.who} className="flex flex-col gap-1 border-t border-border pt-3">
              <dt className="font-medium">{audience.who}</dt>
              <dd className="text-text-muted">{audience.what}</dd>
            </div>
          ))}
        </dl>
      </AboutSection>

      <AboutSection id="le-nom" title="Pourquoi « Floorlight » ?">
        <p>
          <i lang="en">Trading floor</i>, la salle de marché ; <i lang="en">light</i>, la lumière.
        </p>
      </AboutSection>

      <AboutSection id="mission" title="Notre mission">
        <p>Rendre la finance de marché compréhensible.</p>
      </AboutSection>

      <AboutSection id="valeurs" title="Nos valeurs">
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {VALUES.map((value) => (
            <li key={value.title} className="rounded-card surface-glass border p-4">
              <p className="flex items-center gap-2 font-semibold">
                <span className="text-accent-text">{value.icon}</span>
                {value.title}
              </p>
              <p className="mt-2 text-sm text-text-muted">{value.text}</p>
            </li>
          ))}
        </ul>
      </AboutSection>

      <AboutSection id="auteur" title="Qui l'a construit ?">
        <p>
          Mouhamed Ali ABIDI, élève ingénieur à ESPRIT, option Fintech, projet intégré 2026-2027.
        </p>
        <Link
          to="/discover/trading-floor#sous-le-capot"
          className="text-sm text-info-text underline underline-offset-4"
        >
          Comment c'est construit
        </Link>
      </AboutSection>

      <AboutSection id="sources" title="Les sources officielles des données">
        <p className="text-sm text-text-muted">Chaque institution, avec ses conditions.</p>
        <OfficialSources />
      </AboutSection>

      <Card title="Version">
        <PlatformVersion />
      </Card>
    </div>
  );
}
