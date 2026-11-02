import { useState } from "react";

import { withCount } from "@/features/markets/utils/catalogue-filter-options";
import { NEWS_ZONE_LABELS, toFeedLanguage } from "@/features/markets/utils/news";
import type { NewsFeedResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDateTime, formatNumber } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { ActiveFilterChips } from "@/shared/ui/ActiveFilterChips";
import { Card } from "@/shared/ui/Card";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FiltersDialog } from "@/shared/ui/FiltersDialog";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";
import { TogglePill } from "@/shared/ui/TogglePill";

import { useNewsFeeds } from "../hooks/useNewsFeeds";
import {
  type FeedFilters,
  LANGUAGE_LABELS,
  NO_FEED_FILTERS,
  feedChips,
  feedFilterCount,
  filterFeeds,
  subjectChoices,
  subjectLabel,
  toFeedSubject,
  withoutFeedDialogFilters,
} from "../utils/news-feeds";
import { STATUS_FILTER_OPTIONS } from "../utils/status-filter";
import { NewsFeedModal } from "./NewsFeedModal";
import { NewsFeedStatusButton } from "./NewsFeedStatusButton";

const PAGE_SIZE = 10;

/**
 * Flux d'actualités (ADM-02 ; B3 ADR-022 D14) : recherche intelligente (éditeur, code, adresse,
 * instrument, zone ou langue en clair), état, et fenêtre « Filtres » (langue, sujet, lectures en
 * erreur) dont chaque choix dit combien de flux il donnerait. Ajout, modification, archivage ;
 * chaque flux montre sa dernière lecture et son erreur éventuelle ; ils sont lus toutes les
 * 15 minutes.
 */
export function NewsFeedsPanel() {
  const { data, isLoading, error, retry } = useNewsFeeds();
  const timezone = usePreferencesStore((state) => state.timezone);
  const [filters, setFilters] = useState<FeedFilters>(NO_FEED_FILTERS);

  if (isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }
  if (error !== null || data === null) {
    const problem = toProblem(error);
    return (
      <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={retry} />
    );
  }

  const columns: DataTableColumn<NewsFeedResponse>[] = [
    {
      key: "feed",
      header: "Flux",
      sortValue: (feed) => feed.publisher,
      render: (feed) => (
        <span className="flex flex-col">
          <span className="font-medium text-text">{feed.publisher}</span>
          <span className="font-numeric text-xs text-text-muted">
            {feed.code} · {LANGUAGE_LABELS[feed.language]}
          </span>
          <a
            href={feed.url}
            target="_blank"
            rel="noopener noreferrer"
            className="max-w-xs truncate text-xs text-accent-text underline"
          >
            {feed.url}
          </a>
        </span>
      ),
    },
    {
      key: "subjects",
      header: "Concerne",
      render: (feed) => {
        const subjects = [...feed.zones.map((zone) => NEWS_ZONE_LABELS[zone]), ...feed.symbols];
        return subjects.length === 0 ? (
          <span className="whitespace-nowrap text-text-muted">Fil général</span>
        ) : (
          subjects.join(", ")
        );
      },
    },
    {
      key: "lastRead",
      header: "Dernière lecture",
      sortValue: (feed) => feed.lastFetchedAt ?? "",
      render: (feed) => (
        <span className="flex flex-col">
          <span className="font-numeric whitespace-nowrap">
            {feed.lastFetchedAt === null
              ? "Pas encore lu"
              : formatDateTime(feed.lastFetchedAt, timezone)}
          </span>
          {feed.lastError !== null && (
            <span className="max-w-xs text-xs text-loss-text">Erreur : {feed.lastError}</span>
          )}
        </span>
      ),
    },
    {
      key: "articles",
      header: "Titres gardés",
      isNumeric: true,
      sortValue: (feed) => feed.articleCount,
      render: (feed) => feed.articleCount,
    },
    {
      key: "actions",
      header: "Actions",
      render: (feed) => (
        <span className="flex gap-1">
          {feed.isActive && <NewsFeedModal feed={feed} sources={data.sources} />}
          <NewsFeedStatusButton feed={feed} />
        </span>
      ),
    },
  ];
  const shown = filterFeeds(data.feeds, filters);
  /** Nombre de flux que donnerait ce choix, avec les autres filtres. */
  const countWith = (choice: Partial<FeedFilters>) =>
    filterFeeds(data.feeds, { ...filters, ...choice }).length;
  const languages = [...new Set(data.feeds.map((feed) => feed.language))];

  return (
    <Card
      title="Flux d'actualités"
      description="Lus toutes les 15 minutes : seuls les titres, dates et liens sont gardés (90 jours). Un flux archivé n'est plus lu, et ses titres quittent le fil."
      actions={<NewsFeedModal sources={data.sources} />}
    >
      <div className="mb-4 flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <TextField
            label="Rechercher un flux"
            type="search"
            value={filters.query}
            onChange={(event) => {
              setFilters({ ...filters, query: event.target.value });
            }}
            placeholder="Éditeur, code, adresse, symbole, zone, langue…"
            maxLength={80}
            className="min-w-0 flex-1 lg:max-w-md"
          />
          <div className="flex shrink-0 flex-wrap items-end gap-2">
            <SegmentedControl
              label="État des flux"
              value={filters.status}
              options={STATUS_FILTER_OPTIONS}
              onChange={(status) => {
                setFilters({ ...filters, status });
              }}
            />
            <FiltersDialog
              title="Filtrer les flux"
              description="Chaque choix dit combien de flux il donnerait avec les autres filtres."
              activeCount={feedFilterCount(filters)}
              resultCount={shown.length}
              resultLabels={{ one: "flux", other: "flux" }}
              onClear={() => {
                setFilters(withoutFeedDialogFilters(filters));
              }}
            >
              <SelectField
                label="Langue des titres"
                value={filters.language}
                onChange={(event) => {
                  setFilters({ ...filters, language: toFeedLanguage(event.target.value) });
                }}
                options={[
                  { value: "", label: "Toutes les langues" },
                  ...languages.map((language) => ({
                    value: language,
                    label: withCount(LANGUAGE_LABELS[language], countWith({ language })),
                  })),
                ]}
              />
              <SelectField
                label="Sujet"
                value={filters.subject}
                onChange={(event) => {
                  setFilters({ ...filters, subject: toFeedSubject(event.target.value) });
                }}
                options={[
                  { value: "", label: "Tous les sujets" },
                  ...subjectChoices(data.feeds).map((subject) => ({
                    value: subject,
                    label: withCount(subjectLabel(subject), countWith({ subject })),
                  })),
                ]}
              />
              <div className="flex flex-col items-start gap-2">
                <p className="text-sm font-medium text-text">Dernière lecture</p>
                <TogglePill
                  label="En erreur"
                  count={countWith({ isFailingOnly: true })}
                  isPressed={filters.isFailingOnly}
                  onChange={(isFailingOnly) => {
                    setFilters({ ...filters, isFailingOnly });
                  }}
                />
              </div>
            </FiltersDialog>
          </div>
        </div>
        <ActiveFilterChips
          filters={feedChips(filters).map((chip) => ({
            key: chip.key,
            label: chip.label,
            onRemove: () => {
              setFilters(chip.without);
            },
          }))}
          onClearAll={() => {
            setFilters({ ...NO_FEED_FILTERS, status: filters.status });
          }}
        />
        <p role="status" className="text-sm text-text-muted">
          {formatNumber(String(shown.length), 0)}{" "}
          {shown.length > 1 ? "flux affichés" : "flux affiché"} sur{" "}
          {formatNumber(String(data.feeds.length), 0)}
        </p>
      </div>
      <DataTable
        caption="Flux d'actualités"
        columns={columns}
        rows={shown}
        getRowId={(feed) => feed.code}
        pageSize={PAGE_SIZE}
        emptyState={
          <EmptyState
            title="Aucun flux ne correspond"
            description="Essayez un autre mot, ou affichez tous les flux, archivés compris."
          />
        }
      />
    </Card>
  );
}
