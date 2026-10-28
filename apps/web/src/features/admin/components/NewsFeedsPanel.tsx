import { useState } from "react";

import { ZONE_LABELS } from "@/features/markets/utils/macro";
import type { NewsFeedResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDateTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";

import { useNewsFeeds } from "../hooks/useNewsFeeds";
import { type FeedStatusFilter, LANGUAGE_LABELS, filterFeeds } from "../utils/news-feeds";
import { NewsFeedModal } from "./NewsFeedModal";
import { NewsFeedStatusButton } from "./NewsFeedStatusButton";

const PAGE_SIZE = 10;
const STATUS_OPTIONS: { value: FeedStatusFilter; label: string }[] = [
  { value: "active", label: "Actifs" },
  { value: "archived", label: "Archivés" },
  { value: "all", label: "Tous" },
];

/**
 * Flux d'actualités (ADM-02) : recherche, ajout, modification, archivage. Chaque flux montre sa
 * dernière lecture et son erreur éventuelle ; les flux sont lus toutes les 15 minutes.
 */
export function NewsFeedsPanel() {
  const { data, isLoading, error, retry } = useNewsFeeds();
  const timezone = usePreferencesStore((state) => state.timezone);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<FeedStatusFilter>("active");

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
        const subjects = [...feed.zones.map((zone) => ZONE_LABELS[zone]), ...feed.symbols];
        return subjects.length === 0 ? (
          <span className="text-text-muted">Fil général</span>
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
        <span className="flex flex-wrap gap-2">
          {feed.isActive && <NewsFeedModal feed={feed} sources={data.sources} />}
          <NewsFeedStatusButton feed={feed} />
        </span>
      ),
    },
  ];
  const shown = filterFeeds(data.feeds, query, status);

  return (
    <Card title="Flux d'actualités">
      <p className="mb-4 text-sm text-text-muted">
        Lus toutes les 15 minutes : seuls les titres, dates et liens sont gardés (90 jours). Un flux
        archivé n'est plus lu, et ses titres quittent le fil.
      </p>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-full max-w-xs">
            <TextField
              label="Rechercher un flux"
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
              placeholder="Éditeur, code, adresse, symbole…"
            />
          </div>
          <SegmentedControl
            label="État des flux"
            value={status}
            options={STATUS_OPTIONS.map((option) => ({ ...option, accessibleName: option.label }))}
            onChange={setStatus}
          />
        </div>
        <NewsFeedModal sources={data.sources} />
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
