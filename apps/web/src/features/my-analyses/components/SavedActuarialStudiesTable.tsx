import { ShieldCheck } from "lucide-react";
import { Link } from "react-router";

import { formatDateTime } from "@/shared/i18n/format";
import type { StudySummaryResponse } from "@/shared/lib/api/generated/risk-lab";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

/** Mes tarifs, modèles, provisions et simulations (UI-09) : chacun se rouvre dans son onglet. */
export function SavedActuarialStudiesTable({ studies }: { studies: StudySummaryResponse[] }) {
  return (
    <DataTable<StudySummaryResponse>
      caption="Mes études actuarielles"
      rows={studies}
      getRowId={(study) => study.id}
      csvFileName="mes-etudes-actuarielles.csv"
      emptyState={
        <EmptyState
          isCompact
          icon={<ShieldCheck size={24} aria-hidden="true" />}
          title="Aucune étude actuarielle"
          description="Tarifez un produit ou provisionnez un triangle : le résultat se retrouve ici."
          action={
            <ButtonLink to="/actuarial" variant="secondary">
              Ouvrir l'actuariat
            </ButtonLink>
          }
        />
      }
      columns={[
        {
          key: "name",
          header: "Étude",
          render: (study) => (
            <Link to={`/actuarial?onglet=${study.tab}&etude=${study.id}`} className="underline">
              {study.name}
            </Link>
          ),
          csvValue: (study) => study.name,
        },
        {
          key: "kind",
          header: "Type",
          render: (study) => study.kindLabel,
          csvValue: (study) => study.kindLabel,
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
