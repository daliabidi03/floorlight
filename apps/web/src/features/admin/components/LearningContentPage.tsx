import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { formatDateTime } from "@/shared/i18n/format";
import type { LessonEntryResponse } from "@/shared/lib/api/generated/core-api";
import { normalizeForSearch } from "@/shared/lib/search-text";
import { QuietCardsContext } from "@/shared/lib/surface";
import { SHORT_DESKTOP_QUERY, useMediaQuery } from "@/shared/lib/use-media-query";
import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { PageHeader } from "@/shared/ui/PageHeader";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { type StatusTone, StatusPill } from "@/shared/ui/StatusPill";
import { TextField } from "@/shared/ui/TextField";

import { useLearningContents, useLessonOrder } from "../hooks/useLearningContents";
import { LEVEL_LABELS, lessonEditorPath, STATUS_LABELS } from "../utils/lesson-content-form";
import { CourseEditorModal } from "./CourseEditorModal";

const ALL = "";

/** Publiée, brouillon, archivée : la pastille dit où en est la leçon. */
const STATUS_TONES: Record<LessonEntryResponse["status"], StatusTone> = {
  PUBLISHED: "positive",
  DRAFT: "warning",
  ARCHIVED: "neutral",
};

/**
 * Contenus pédagogiques (ADM-03, ADR-027) : les trois parcours, puis toutes les leçons, brouillons
 * et archivées comprises ; chercher, filtrer, ordonner, écrire une nouvelle leçon. Réservé au
 * formateur et à l'administrateur ; chaque geste est inscrit au journal d'audit.
 */
export function LearningContentPage() {
  const { lessons, catalogue, error, retry } = useLearningContents();
  const order = useLessonOrder();
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const isShortDesktop = useMediaQuery(SHORT_DESKTOP_QUERY);
  const isPending = (lessons === null || catalogue === null) && error === null;
  const minQuestions = catalogue?.minQuizQuestions ?? 0;
  const shown = (lessons ?? []).filter(
    (lesson) =>
      (level === ALL || lesson.level === level) &&
      (status === ALL || lesson.status === status) &&
      normalizeForSearch(`${lesson.title} ${lesson.slug}`).includes(normalizeForSearch(query)),
  );
  const columns: DataTableColumn<LessonEntryResponse>[] = [
    {
      key: "title",
      header: "Leçon",
      render: (row) => (
        <Link
          to={lessonEditorPath(row.slug)}
          // Le nom en texte, souligné au survol, comme les autres tableaux (EXT-243, jury)
          className="font-medium text-text underline-offset-4 hover:underline"
        >
          {row.title}
        </Link>
      ),
      sortValue: (row) => row.title,
      csvValue: (row) => row.title,
    },
    {
      key: "status",
      header: "État",
      render: (row) => (
        <StatusPill tone={STATUS_TONES[row.status]}>{STATUS_LABELS[row.status]}</StatusPill>
      ),
      csvValue: (row) => STATUS_LABELS[row.status],
    },
    {
      key: "level",
      header: "Parcours",
      render: (row) => LEVEL_LABELS[row.level],
      csvValue: (row) => LEVEL_LABELS[row.level],
    },
    {
      key: "position",
      header: "Rang",
      isNumeric: true,
      render: (row) => row.position,
      csvValue: (row) => String(row.position),
    },
    {
      key: "questions",
      header: "Questions",
      isNumeric: true,
      render: (row) =>
        row.activeQuestions < minQuestions
          ? `${String(row.activeQuestions)} (${String(minQuestions)} pour publier)`
          : row.activeQuestions,
      sortValue: (row) => row.activeQuestions,
      csvValue: (row) => String(row.activeQuestions),
    },
    {
      key: "exercises",
      header: "Exercices",
      isNumeric: true,
      render: (row) => row.activeExercises,
      csvValue: (row) => String(row.activeExercises),
    },
    {
      key: "updatedAt",
      header: "Modifiée le",
      // La date sur une ligne, la version dessous (jury d'EXT-242 : « · version 1 » passait à la
      // ligne en commençant par un point ; une colonne de plus coupait le titre de la leçon à 1 280 px)
      render: (row) => (
        <span className="flex flex-col">
          <span className="whitespace-nowrap">{formatDateTime(row.updatedAt)}</span>
          <span className="text-xs text-text-muted">version {row.version}</span>
        </span>
      ),
      sortValue: (row) => row.updatedAt,
      csvValue: (row) => row.updatedAt,
    },
    {
      key: "order",
      header: "Ordre",
      render: (row) => (
        <span className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Monter « ${row.title} »`}
            disabled={order.movingSlug !== null}
            onClick={() => {
              order.move(row.slug, "UP");
            }}
          >
            <ArrowUp size={16} aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Descendre « ${row.title} »`}
            disabled={order.movingSlug !== null}
            onClick={() => {
              order.move(row.slug, "DOWN");
            }}
          >
            <ArrowDown size={16} aria-hidden="true" />
          </Button>
        </span>
      ),
    },
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Contenus pédagogiques"
        description="Une leçon se publie avec un quiz d'au moins 5 questions."
        actions={
          <ButtonLink
            to="/admin/learning-content/new-lesson"
            icon={<Plus size={16} aria-hidden="true" />}
          >
            Nouvelle leçon
          </ButtonLink>
        }
      />
      {error !== null && (
        <ErrorState message="Les contenus ne se sont pas chargés." onRetry={retry} />
      )}
      {order.problem !== null && (
        <Notice tone="error" title="Changement refusé">
          {order.problem}
        </Notice>
      )}
      {/* Parcours et leçons, lus en même temps, s'affichent ensemble : les cartes des parcours
          ne poussent plus la liste vers le bas à leur arrivée (analyse du 14/11/2026) */}
      {isPending && <Skeleton className="h-[36rem] w-full" />}
      {!isPending && catalogue !== null && (
        <section
          aria-label="Parcours"
          className="grid grid-cols-1 gap-4 lg:grid-cols-3"
          data-primary
        >
          <QuietCardsContext value={isShortDesktop}>
            {catalogue.courses.map((course) => (
              <Card
                key={course.level}
                title={course.title}
                description={isShortDesktop ? course.summary : undefined}
                actions={
                  <CourseEditorModal
                    course={course}
                    isSaving={order.isSavingCourse}
                    problem={order.problem}
                    onSave={(title, summary, onSaved) => {
                      order.updateCourse(course.level, title, summary, onSaved);
                    }}
                  />
                }
              >
                {!isShortDesktop && <p className="text-sm text-text-muted">{course.summary}</p>}
              </Card>
            ))}
          </QuietCardsContext>
        </section>
      )}
      {!isPending && (
        <Card title="Leçons">
          <div className="mb-4 flex flex-wrap items-end gap-4">
            <div className="w-full max-w-72">
              <TextField
                label="Rechercher une leçon"
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                }}
              />
            </div>
            <div className="w-48">
              <SelectField
                label="Parcours"
                value={level}
                onChange={(event) => {
                  setLevel(event.target.value);
                }}
                options={[
                  { value: ALL, label: "Tous les parcours" },
                  ...Object.entries(LEVEL_LABELS).map(([value, label]) => ({ value, label })),
                ]}
              />
            </div>
            <div className="w-48">
              <SelectField
                label="État"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                }}
                options={[
                  { value: ALL, label: "Tous les états" },
                  ...Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })),
                ]}
              />
            </div>
          </div>
          <DataTable
            caption="Leçons de l'Académie"
            columns={columns}
            rows={shown}
            getRowId={(row) => row.slug}
            pageSize={25}
            csvFileName="lecons-academie"
            emptyState={
              <EmptyState
                title="Aucune leçon ne correspond"
                description="Changez la recherche ou les filtres, ou écrivez une nouvelle leçon."
              />
            }
          />
        </Card>
      )}
    </div>
  );
}
