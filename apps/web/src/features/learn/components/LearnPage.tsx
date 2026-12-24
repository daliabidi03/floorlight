import { useSession } from "@/features/auth/hooks/useSession";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePublicAcademy } from "../hooks/usePublicAcademy";
import { CourseOverview } from "./CourseOverview";
import { GlossaryBrowser } from "./GlossaryBrowser";
import { SampleLessonCard } from "./SampleLessonCard";
import { SectionNav } from "@/shared/ui/SectionNav";
import { PageHeader } from "@/shared/ui/PageHeader";

const SECTIONS = [
  { id: "parcours", title: "Les parcours" },
  { id: "lecon-exemple", title: "Une leçon d'exemple" },
  { id: "glossaire", title: "Le glossaire" },
] as const;
const SKELETON_COURSES = 3;

/**
 * Apprendre (ADR-029 D1, D2, EXT-97) : l'entrée publique de l'Académie. Les parcours, une leçon
 * d'exemple lisible sans compte, le glossaire central, puis l'inscription. Suivre une leçon et passer ses quiz demande
 * un compte : la progression est personnelle.
 */
export function LearnPage() {
  const { courses, hasError, retry } = usePublicAcademy();
  const isSignedIn = useSession() === "authenticated";
  return (
    <div className="public-frame flex flex-col gap-16 py-12 md:py-16">
      <PageHeader
        title="Apprendre la finance"
        description="Trois parcours de leçons courtes, chacune avec son quiz et un exercice dans le simulateur ; et le glossaire de tous les termes de la plateforme."
        // Un visiteur trouve l'inscription dans la barre et en bas de page (EXT-98)
        actions={isSignedIn ? <ButtonLink to="/academy">Ouvrir l'Académie</ButtonLink> : undefined}
      />

      <SectionNav label="Sommaire d'Apprendre" sections={SECTIONS} topClassName="top-16" />

      <section aria-labelledby="parcours" className="flex flex-col gap-6">
        <div className="flex max-w-3xl flex-col gap-2">
          <h2 id="parcours" className="font-display text-2xl font-bold md:text-3xl">
            Les parcours de l'Académie
          </h2>
          <p className="text-text-muted">À suivre dans l'ordre.</p>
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
              <Skeleton key={index} className="h-[23rem] w-full" />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="lecon-exemple" className="flex flex-col gap-6">
        <h2 id="lecon-exemple" className="font-display text-2xl font-bold md:text-3xl">
          Une leçon, sans compte
        </h2>
        <SampleLessonCard />
      </section>

      <section aria-labelledby="glossaire" className="flex flex-col gap-6">
        <div className="flex max-w-3xl flex-col gap-2">
          <h2 id="glossaire" className="font-display text-2xl font-bold md:text-3xl">
            Le glossaire
          </h2>
          <p className="text-text-muted">
            Chaque terme financier de la plateforme, en une phrase et avec un exemple chiffré.
          </p>
        </div>
        <GlossaryBrowser />
      </section>

      {!isSignedIn && (
        <section
          aria-labelledby="inscription"
          className="flex flex-col items-start gap-4 border-t border-border pt-10"
        >
          <h2 id="inscription" className="font-display text-2xl font-bold md:text-3xl">
            Votre progression, leçon par leçon
          </h2>
          <p className="text-text-muted">Quiz, exercices et suivi : un compte gratuit suffit.</p>
          <ButtonLink to="/register">Commencer gratuitement</ButtonLink>
        </section>
      )}
    </div>
  );
}
