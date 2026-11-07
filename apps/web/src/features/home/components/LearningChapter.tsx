import { GraduationCap, Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Stagger, StaggerItem } from "@/shared/ui/motion/Stagger";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";

import { useChapterVisibility } from "../hooks/useChapterVisibility";
import { useGlossarySearch } from "../hooks/useGlossarySearch";
import { DemoFrame } from "./DemoFrame";
import { HomeChapter } from "./HomeChapter";

/**
 * Chapitre 04, l'apprentissage : le glossaire central, interrogeable en direct (le même que les
 * bulles « C'est quoi ? » de chaque écran), et l'Académie, qui le prolonge en parcours.
 */
export function LearningChapter() {
  const { ref, isNear } = useChapterVisibility();
  const [query, setQuery] = useState("");
  const { totalCount, matchCount, results, isLoading, hasError, retry } = useGlossarySearch(
    query,
    isNear,
  );

  return (
    <HomeChapter
      id="l-apprentissage"
      sectionRef={ref}
      lead={
        <>
          <p>
            Chaque terme financier de Floorlight a sa bulle « C'est quoi ? » : une définition en une
            phrase et un exemple chiffré, lus dans un seul glossaire.
          </p>
          <p>
            Le même glossaire nourrira l'Académie : on apprend une notion, on la pratique aussitôt.
          </p>
        </>
      }
      takeaway="on comprend un marché en pratiquant : chaque notion se voit dans le simulateur, chaque mécanisme renvoie à sa notion."
    >
      <div className="flex flex-col gap-5">
        <DemoFrame
          label="Glossaire central, en direct"
          inWords={
            totalCount === 0
              ? "le glossaire se charge."
              : `${String(totalCount)} notions expliquées ; ${query === "" ? "quatre notions des chapitres précédents" : `${String(matchCount)} trouvées pour « ${query} »`}.`
          }
        >
          <div className="flex flex-col gap-4">
            <TextField
              label="Cherchez une notion"
              type="search"
              value={query}
              placeholder="ex. volatilité, obligation, stop-loss"
              hint={
                totalCount === 0
                  ? undefined
                  : `${String(totalCount)} notions, chacune avec un exemple chiffré.`
              }
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
            {isLoading && <Skeleton className="h-48 w-full" />}
            {hasError && <ErrorState message="Le glossaire n'a pas pu être lu." onRetry={retry} />}
            {!isLoading && !hasError && results.length === 0 && (
              <EmptyState
                icon={<Search size={20} aria-hidden="true" />}
                title="Aucune notion trouvée"
                description="Essayez un autre mot, sans accent ou au singulier."
              />
            )}
            {results.length > 0 && (
              <Stagger
                isOnView
                as="ul"
                key={query}
                label="Notions trouvées"
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                {results.map((term) => (
                  <StaggerItem
                    as="li"
                    key={term.code}
                    className="rounded-card border border-border p-4"
                  >
                    <h3 className="text-base font-semibold">{term.term}</h3>
                    <p className="mt-1 text-sm">{term.definition}</p>
                    <p className="mt-2 text-sm text-text-muted">
                      <span className="font-medium text-text">Exemple : </span>
                      {term.example}
                    </p>
                  </StaggerItem>
                ))}
              </Stagger>
            )}
          </div>
        </DemoFrame>
        <div className="flex gap-4 rounded-card border border-border p-5">
          <GraduationCap size={24} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
          <div>
            <p className="font-semibold">L'Académie</p>
            <p className="mt-1 text-sm text-text-muted">
              Des parcours, des leçons, des exercices et des quiz, avec la progression de chacun ;
              puis l'Arène : concours, défis, classements et badges.
            </p>
            <Link
              to="/learn"
              className="mt-2 inline-flex min-h-10 items-center text-accent-text underline"
            >
              Voir les parcours
            </Link>
          </div>
        </div>
      </div>
    </HomeChapter>
  );
}
