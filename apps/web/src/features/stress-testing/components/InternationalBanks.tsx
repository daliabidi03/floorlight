import { ArrowUpRight } from "lucide-react";
import { useState } from "react";

import type { SupervisoryResultResponse } from "@/shared/lib/api/generated/risk-lab";
import { formatDate, formatNumber } from "@/shared/i18n/format";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useSupervisoryResults } from "../hooks/usePublications";
import { ratio } from "../utils/analyses";

type Authority = "EBA" | "FED" | "BOE";
const AUTHORITY_LABELS: Record<Authority, string> = {
  EBA: "EBA 2025",
  FED: "Réserve fédérale 2026",
  BOE: "Banque d'Angleterre 2025",
};
const PAGE_SIZE = 12;

/**
 * Les banques internationales, résultats officiels uniquement (EXT-136) : chaque banque du dernier
 * stress test de l'EBA et de la Réserve fédérale, ses chiffres tels que publiés, sa source, sa
 * licence et sa date. Le minimum de l'EBA est calculé ici sur ses chiffres : la colonne le dit.
 */
export function InternationalBanks() {
  const { supervisory, problem, retry } = useSupervisoryResults();
  const [authority, setAuthority] = useState<Authority>("EBA");
  if (problem !== null) {
    return <ErrorState message={problem.detail} onRetry={retry} />;
  }
  if (supervisory === null) {
    return <Skeleton className="h-96 w-full" />;
  }
  const source = supervisory.sources.find((item) => item.authority === authority);
  const rows = supervisory.results.filter((item) => item.authority === authority);
  return (
    <Card title="Banques internationales" actions={<DataBadge kind="official" />} headingLevel={3}>
      <div className="flex flex-col gap-4">
        <SegmentedControl<Authority>
          label="Superviseur"
          value={authority}
          onChange={setAuthority}
          options={(["EBA", "FED", "BOE"] as const).map((value) => ({
            value,
            label: AUTHORITY_LABELS[value],
          }))}
        />
        {source !== undefined && (
          <div className="flex flex-col gap-1 text-sm">
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-1 font-medium text-accent-text underline-offset-4 hover:underline"
            >
              {source.name}
              <ArrowUpRight aria-hidden="true" className="size-3.5" />
              <span className="sr-only"> (nouvel onglet)</span>
            </a>
            <p className="text-text-muted">{source.measure}</p>
            <p className="text-xs text-text-muted">
              {source.selection} {source.licence} · récupéré le {formatDate(source.retrievedOn)}
            </p>
          </div>
        )}
        <DataTable<SupervisoryResultResponse>
          caption={`Résultats publiés par ${AUTHORITY_LABELS[authority]}, banque par banque`}
          rows={rows}
          getRowId={(row) => row.identifier}
          emptyState={null}
          pageSize={PAGE_SIZE}
          hasCardsOnPhone
          csvFileName={`stress-test-${authority.toLowerCase()}-banques.csv`}
          columns={[
            {
              key: "bank",
              header: "Banque",
              render: (row) => row.bankName,
              sortValue: (row) => row.bankName,
              csvValue: (row) => row.bankName,
            },
            {
              key: "country",
              header: "Pays",
              render: (row) => row.country,
              sortValue: (row) => row.country,
              csvValue: (row) => row.country,
            },
            {
              key: "start",
              header: "CET1 au départ",
              isNumeric: true,
              render: (row) => ratio(row.cet1Start),
              sortValue: (row) => row.cet1Start,
              csvValue: (row) => formatNumber(row.cet1Start * 100, 2),
            },
            {
              key: "minimum",
              header: "CET1 au plus bas",
              isNumeric: true,
              render: (row) => (
                <span className="inline-flex items-center gap-2">
                  {ratio(row.cet1Min)}
                  <span className="text-xs text-text-muted">
                    {row.minimumOrigin === "PUBLISHED" ? "publié" : "calculé"}
                  </span>
                </span>
              ),
              sortValue: (row) => row.cet1Min,
              csvValue: (row) => formatNumber(row.cet1Min * 100, 2),
            },
            {
              key: "depletion",
              header: "Baisse (points)",
              isNumeric: true,
              render: (row) => formatNumber(row.depletion, 1),
              sortValue: (row) => row.depletion,
              csvValue: (row) => formatNumber(row.depletion, 2),
            },
          ]}
        />
      </div>
    </Card>
  );
}
