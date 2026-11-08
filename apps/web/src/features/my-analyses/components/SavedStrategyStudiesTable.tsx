import { ShieldQuestion } from "lucide-react";
import { Link } from "react-router";

import {
  PATHS_STUDY_PARAM,
  TUNING_STUDY_PARAM,
  UNCERTAINTY_STUDY_PARAM,
} from "@/features/strategies/hooks/useRobustnessStudy";
import { formatDateTime } from "@/shared/i18n/format";
import type { StudySummaryResponse } from "@/shared/lib/api/generated/market-engine";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

/** Chaque sorte d'étude : son nom et le paramètre de l'adresse qui la rouvre. */
const STUDY_KINDS: Record<string, { label: string; param: string }> = {
  PATHS: { label: "Éventail des chemins", param: PATHS_STUDY_PARAM },
  TUNING: { label: "Surapprentissage", param: TUNING_STUDY_PARAM },
  UNCERTAINTY: { label: "Face à l'incertitude", param: UNCERTAINTY_STUDY_PARAM },
};

function kindLabel(kind: string): string {
  return STUDY_KINDS[kind]?.label ?? kind;
}

function studyAddress(study: StudySummaryResponse): string {
  return `/strategies?${STUDY_KINDS[study.kind]?.param ?? TUNING_STUDY_PARAM}=${study.id}`;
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
