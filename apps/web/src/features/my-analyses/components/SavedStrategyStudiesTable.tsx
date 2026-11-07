import { ShieldQuestion } from "lucide-react";
import { Link } from "react-router";

import {
  PATHS_STUDY_PARAM,
  TUNING_STUDY_PARAM,
} from "@/features/strategies/hooks/useRobustnessStudy";
import { formatDateTime } from "@/shared/i18n/format";
import type { StudySummaryResponse } from "@/shared/lib/api/generated/market-engine";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

const PATHS_KIND = "PATHS";

function kindLabel(kind: string): string {
  return kind === PATHS_KIND ? "Éventail des chemins" : "Surapprentissage";
}

function studyAddress(study: StudySummaryResponse): string {
  const param = study.kind === PATHS_KIND ? PATHS_STUDY_PARAM : TUNING_STUDY_PARAM;
  return `/strategies?${param}=${study.id}`;
}

/** Mes tests de robustesse (EXT-14, EXT-15) : chacun se rouvre dans l'écran Stratégies. */
export function SavedStrategyStudiesTable({ studies }: { studies: StudySummaryResponse[] }) {
  return (
    <DataTable<StudySummaryResponse>
      caption="Mes tests de robustesse"
      rows={studies}
      getRowId={(study) => study.id}
      csvFileName="mes-tests-de-robustesse.csv"
      emptyState={
        <EmptyState
          isCompact
          icon={<ShieldQuestion size={24} aria-hidden="true" />}
          title="Aucun test de robustesse"
          description="Après un backtest, demandez si le résultat tient : le test se retrouve ici."
          action={
            <ButtonLink to="/strategies" variant="secondary">
              Ouvrir les stratégies
            </ButtonLink>
          }
        />
      }
      columns={[
        {
          key: "name",
          header: "Test",
          render: (study) => (
            <Link to={studyAddress(study)} className="underline">
              {study.name}
            </Link>
          ),
          csvValue: (study) => study.name,
        },
        {
          key: "kind",
          header: "Type",
          render: (study) => kindLabel(study.kind),
          csvValue: (study) => kindLabel(study.kind),
        },
        {
          key: "date",
          header: "Calculé le",
          render: (study) => formatDateTime(study.createdAt),
          csvValue: (study) => study.createdAt,
        },
      ]}
    />
  );
}
