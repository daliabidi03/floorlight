import { useSession } from "@/features/auth/hooks/useSession";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePublicAcademy } from "../hooks/usePublicAcademy";
import { CourseOverview } from "./CourseOverview";
import { GlossaryBrowser } from "./GlossaryBrowser";
import { PagePurpose } from "@/shared/ui/PagePurpose";

const SKELETON_COURSES = 3;

/**
 * Apprendre (ADR-029 D1, D2) : les parcours de l'Académie, du premier ordre aux stratégies
 * d'options, et le glossaire central, ouverts à tous. Suivre une leçon et passer ses quiz demande
 * un compte : la progression est personnelle.
 */
export function LearnPage() {
  const { courses, hasError, retry } = usePublicAcademy();
  const isSignedIn = useSession() === "authenticated";
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-16 px-4 py-12 md:px-6 md:py-16">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex max-w-3xl flex-col gap-3">
          <h1 className="font-display text-[clamp(2.25rem,5vw,3.5rem)] leading-tight font-normal tracking-[-0.015em]">
            Apprendre
          </h1>
          <PagePurpose />
          <p className="text-lg text-text-muted">
            Trois parcours de leçons courtes, chacune avec son quiz et un exercice dans le
            simulateur ; et le glossaire de tous les termes de la plateforme.
          </p>
        </div>
        {isSignedIn ? (
          <ButtonLink to="/academy">Ouvrir l'Académie</ButtonLink>
        ) : (
          <ButtonLink to="/register">Commencer gratuitement</ButtonLink>
        )}
      </header>

      <section aria-labelledby="parcours" className="flex flex-col gap-6">
        <div className="flex max-w-3xl flex-col gap-2">
          <h2 id="parcours" className="text-2xl">
            Les parcours de l'Académie
          </h2>
          <p className="text-text-muted">
            Dans l'ordre : chaque parcours s'appuie sur le précédent. Les leçons se lisent avec un
            compte gratuit, qui garde votre progression.
          </p>
        </div>
        {courses !== null ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {courses.map((course, index) => (
              <CourseOverview key={course.level} course={course} rank={index + 1} />
            ))}
          </div>
        ) : hasError ? (
          <ErrorState message="Les parcours n'ont pas pu être lus." onRetry={retry} />
        ) : (
          <div aria-busy="true" className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {Array.from({ length: SKELETON_COURSES }, (_, index) => (
              <Skeleton key={index} className="h-[30rem] w-full" />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="glossaire" className="flex flex-col gap-6">
        <div className="flex max-w-3xl flex-col gap-2">
          <h2 id="glossaire" className="text-2xl">
            Le glossaire
          </h2>
          <p className="text-text-muted">
            Chaque terme financier de la plateforme, en une phrase et avec un exemple chiffré.
          </p>
        </div>
        <GlossaryBrowser />
      </section>
    </div>
  );
}
