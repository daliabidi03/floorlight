import { Archive, Eye, Send } from "lucide-react";
import { useNavigate, useParams } from "react-router";

import { BackLink } from "@/shared/ui/BackLink";
import { formatDateTime } from "@/shared/i18n/format";
import { lessonPath } from "@/shared/lib/academy-links";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Tabs } from "@/shared/ui/Tabs";

import { useGlossaryOptions, useLearningContents } from "../hooks/useLearningContents";
import { useLessonChanges, useLessonContent } from "../hooks/useLessonContent";
import {
  EMPTY_LESSON,
  LEVEL_LABELS,
  lessonEditorPath,
  STATUS_LABELS,
  toFormValues,
  toLessonFields,
} from "../utils/lesson-content-form";
import { LessonContentForm } from "./LessonContentForm";
import { LessonExercisesPanel } from "./LessonExercisesPanel";
import { QuizQuestionsPanel } from "./QuizQuestionsPanel";

/**
 * Une leçon dans l'éditeur (ADM-03, ADR-027) : son contenu, son quiz et ses exercices ; la publier
 * (avec un quiz d'au moins 5 questions), l'archiver ou la rétablir. Une nouvelle leçon naît en
 * brouillon.
 */
export function LessonEditorPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const isNew = slug === undefined;
  const { catalogue, error: catalogueError, retry: retryCatalogue } = useLearningContents();
  const glossaryOptions = useGlossaryOptions();
  const { lesson, error, retry } = useLessonContent(slug ?? null);
  const changes = useLessonChanges((created) => {
    void navigate(lessonEditorPath(created.slug), { replace: true });
  });
  const failure = error ?? catalogueError;
  const isReady = catalogue !== null && (isNew || lesson !== null);
  // Le titre d'une leçon et sa rangée de badges arrivent avec elle, l'éditeur aussi : jusque-là,
  // des formes grises seulement. L'en-tête « Leçon » ne grandit plus en poussant tout vers le bas
  // (analyse du 14/11/2026).
  if (!isReady && failure === null) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true">
        <BackLink to="/admin/learning-content" label="Contenus pédagogiques" />
        <Skeleton className="h-12 w-80" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <BackLink to="/admin/learning-content" label="Contenus pédagogiques" />
      <PageHeader
        title={isNew ? "Nouvelle leçon" : (lesson?.title ?? "Leçon")}
        isEntityTitle={!isNew}
        badges={
          lesson === null ? undefined : (
            <span className="text-sm text-text-muted">
              {`${LEVEL_LABELS[lesson.level]} · rang ${String(lesson.position)} · ${STATUS_LABELS[lesson.status]} · version ${String(lesson.version)}`}
            </span>
          )
        }
        description={
          lesson === null
            ? "Une nouvelle leçon naît en brouillon : les élèves ne la voient qu'une fois publiée."
            : `Modifiée le ${formatDateTime(lesson.updatedAt)}.`
        }
        actions={
          lesson !== null && (
            <div className="flex flex-wrap gap-2">
              {lesson.status === "PUBLISHED" && (
                <ButtonLink
                  to={lessonPath(lesson.slug)}
                  variant="secondary"
                  icon={<Eye size={16} aria-hidden="true" />}
                >
                  Voir comme un élève
                </ButtonLink>
              )}
              {lesson.status !== "PUBLISHED" && (
                <Button
                  icon={<Send size={16} aria-hidden="true" />}
                  disabled={changes.isSaving}
                  onClick={() => {
                    changes.publish(lesson.slug);
                  }}
                >
                  {lesson.status === "ARCHIVED" ? "Rétablir" : "Publier"}
                </Button>
              )}
              {lesson.status !== "ARCHIVED" && (
                <Button
                  variant="secondary"
                  icon={<Archive size={16} aria-hidden="true" />}
                  disabled={changes.isSaving}
                  onClick={() => {
                    changes.archive(lesson.slug);
                  }}
                >
                  Archiver
                </Button>
              )}
            </div>
          )
        }
      />
      {failure !== null && (
        <ErrorState
          message={toProblem(failure).detail}
          correlationId={toProblem(failure).correlationId}
          onRetry={() => {
            retry();
            retryCatalogue();
          }}
        />
      )}
      {!isNew && changes.problem !== null && (
        <Notice tone="error" title="Changement refusé">
          {changes.problem}
        </Notice>
      )}
      {isReady && isNew && (
        <LessonContentForm
          catalogue={catalogue}
          glossaryOptions={glossaryOptions}
          initial={EMPTY_LESSON}
          isNew
          isSaving={changes.isSaving}
          problem={changes.problem}
          onSubmit={(values) => {
            const names =
              catalogue.diagramTypes.find((kind) => kind.type === values.diagram.type)
                ?.parameterNames ?? [];
            changes.create(values.level, toLessonFields(values, names));
          }}
        />
      )}
      {isReady && lesson !== null && (
        <Tabs
          label="Leçon"
          items={[
            {
              value: "contenu",
              label: "Contenu",
              content: (
                <LessonContentForm
                  key={`${lesson.slug}-${String(lesson.version)}`}
                  catalogue={catalogue}
                  glossaryOptions={glossaryOptions}
                  initial={toFormValues(lesson)}
                  isNew={false}
                  status={
                    <>
                      <span className="text-sm text-text-muted">
                        {STATUS_LABELS[lesson.status]}
                      </span>
                      {lesson.status === "PUBLISHED" && (
                        <ButtonLink
                          to={lessonPath(lesson.slug)}
                          variant="ghost"
                          size="sm"
                          icon={<Eye size={16} aria-hidden="true" />}
                        >
                          Aperçu
                        </ButtonLink>
                      )}
                    </>
                  }
                  isSaving={changes.isSaving}
                  problem={null}
                  onSubmit={(values) => {
                    const names =
                      catalogue.diagramTypes.find((kind) => kind.type === values.diagram.type)
                        ?.parameterNames ?? [];
                    changes.update(lesson.slug, lesson.version, toLessonFields(values, names));
                  }}
                />
              ),
            },
            {
              value: "quiz",
              label: `Quiz (${String(lesson.questions.filter((question) => question.archivedAt === null).length)})`,
              content: (
                <QuizQuestionsPanel
                  questions={lesson.questions}
                  minQuestions={catalogue.minQuizQuestions}
                  isSaving={changes.isSaving}
                  problem={changes.problem}
                  onEditorOpen={changes.reset}
                  onSave={(position, question, onSaved) => {
                    changes.saveQuestion(lesson.slug, position, question, onSaved);
                  }}
                  onArchive={(position) => {
                    changes.archiveQuestion(lesson.slug, position);
                  }}
                />
              ),
            },
            {
              value: "exercices",
              label: `Exercices (${String(lesson.exercises.filter((exercise) => exercise.archivedAt === null).length)})`,
              content: (
                <LessonExercisesPanel
                  exercises={lesson.exercises}
                  checks={catalogue.exerciseChecks}
                  isSaving={changes.isSaving}
                  problem={changes.problem}
                  onEditorOpen={changes.reset}
                  onSave={(code, exercise, onSaved) => {
                    changes.saveExercise(lesson.slug, code, exercise, onSaved);
                  }}
                  onSetArchived={changes.setExerciseArchived}
                />
              ),
            },
          ]}
        />
      )}
    </div>
  );
}
