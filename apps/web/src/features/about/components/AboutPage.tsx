import { BookOpen, ExternalLink, Eye, Landmark, MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { useOfficialSources } from "@/features/home/hooks/useOfficialSources";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePlatformInfo } from "../hooks/usePlatformInfo";
import { PagePurpose } from "@/shared/ui/PagePurpose";

const ENVIRONMENT_LABELS: Record<string, string> = {
  development: "développement",
  test: "test",
  production: "production",
};

/** Les quatre valeurs de Floorlight, chacune avec ce qu'elle change concrètement à l'écran. */
const VALUES: { icon: ReactNode; title: string; text: string }[] = [
  {
    icon: <BookOpen size={18} aria-hidden="true" />,
    title: "Apprendre",
    text: "Chaque écran explique ce qu'il montre : une bulle « C'est quoi ? » sur chaque terme, une phrase « À retenir » sous chaque graphique, une formule documentée derrière chaque chiffre.",
  },
  {
    icon: <Eye size={18} aria-hidden="true" />,
    title: "Transparence",
    text: "Le coût d'un ordre et le risque qu'il ajoute sont connus avant l'envoi. Chaque action d'administration est inscrite dans un journal que l'on peut vérifier.",
  },
  {
    icon: <Landmark size={18} aria-hidden="true" />,
    title: "Données réelles et sourcées",
    text: "Les prix viennent de sources publiques quand leurs conditions le permettent, chacune citée avec sa licence. Ce qui est simulé porte toujours le badge « Simulé ».",
  },
  {
    icon: <MapPin size={18} aria-hidden="true" />,
    title: "Ancrage tunisien",
    text: "La Bourse de Tunis et le TUNINDEX, le dinar au cours officiel de la Banque centrale de Tunisie, les statistiques de l'Institut National de la Statistique, une interface en français.",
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
      <header className="flex flex-col gap-4">
        <h1 className="text-3xl">À propos de Floorlight</h1>
        <PagePurpose />
        <p className="text-lg text-text-muted">
          Floorlight est une salle de marché simulée, sur le web. On y apprend la finance de marché
          sans risquer d'argent réel.
        </p>
        <p className="text-lg text-text-muted">
          Les cours sont réels quand une source publique le permet. Avant chaque ordre, vous voyez
          son coût et le risque qu'il ajoute.
        </p>
      </header>

      <AboutSection id="pour-qui" title="Pour qui ?">
        <ul className="flex list-disc flex-col gap-2 pl-5">
          <li>
            Les étudiants, en finance, en ingénierie ou en gestion, et tous les curieux qui veulent
            comprendre comment fonctionne une salle de marché.
          </li>
          <li>
            Les enseignants et les formateurs, qui écrivent les leçons, les quiz, les exercices, les
            concours et les scénarios de marché, et suivent la progression de leurs apprenants, vus
            sous leur pseudonyme.
          </li>
          <li>
            Les analystes, pour mesurer la résistance des banques conventionnelles et islamiques et
            tarifer l'assurance : stress tests et actuariat sont à venir.
          </li>
        </ul>
      </AboutSection>

      <AboutSection id="le-nom" title="Pourquoi « Floorlight » ?">
        <p>
          Le <i lang="en">trading floor</i>, c'est la salle de marché ; <i lang="en">light</i>, la
          lumière. Floorlight éclaire ce qui s'y passe : d'où vient un prix, ce que coûte un ordre,
          ce que l'on risque.
        </p>
      </AboutSection>

      <AboutSection id="mission" title="Notre mission">
        <p>
          Rendre la finance de marché compréhensible par tous, en montrant ses vrais mécanismes avec
          de vraies données, sans jamais engager d'argent réel.
        </p>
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
          Floorlight est réalisé par Mouhamed Ali ABIDI, élève ingénieur en informatique à ESPRIT,
          option Fintech, dans le cadre du projet intégré 2026-2027.
        </p>
        <p className="text-sm text-text-muted">
          Comment c'est construit, et avec quelles bibliothèques :{" "}
          <Link
            to="/discover/trading-floor#sous-le-capot"
            className="text-info-text underline underline-offset-4"
          >
            le chapitre « Sous le capot »
          </Link>
          .
        </p>
      </AboutSection>

      <AboutSection id="sources" title="Les sources officielles des données">
        <p className="text-sm text-text-muted">
          Chaque écran cite ses sources ; voici toutes les institutions publiques dont Floorlight
          lit les données, chacune avec ses conditions d'utilisation.
        </p>
        <OfficialSources />
      </AboutSection>

      <Card title="Version">
        <PlatformVersion />
      </Card>
    </div>
  );
}
