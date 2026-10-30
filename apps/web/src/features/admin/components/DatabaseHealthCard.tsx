import { CircleCheck } from "lucide-react";

import { formatNumber } from "@/shared/i18n/format";
import type { SupervisionDatabaseResponse } from "@/shared/lib/api/generated/core-api";
import { Card } from "@/shared/ui/Card";
import { Notice } from "@/shared/ui/Notice";

const BYTES_PER_MEGABYTE = 1024 * 1024;
const SIZE_DIGITS = 1;
const COUNT_DIGITS = 0;

/**
 * La base de données vue par la supervision (ADM-12, ADR-018) : sa taille, et les lignes tombées
 * dans une partition par défaut, qui doit rester vide.
 */
export function DatabaseHealthCard({ database }: { database: SupervisionDatabaseResponse }) {
  const misplaced = database.defaultPartitionRows.filter((partition) => partition.rows > 0);
  return (
    <Card
      title="La base de données tient-elle ?"
      description={`Base PostgreSQL de la plateforme : ${formatNumber(database.sizeBytes / BYTES_PER_MEGABYTE, SIZE_DIGITS)} Mo`}
      headingLevel={3}
    >
      {misplaced.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-gain-text">
          <CircleCheck size={16} aria-hidden="true" />
          Chaque exécution et chaque entrée du journal est dans la partition de son mois.
        </p>
      ) : (
        <Notice tone="warning" title="Des lignes attendent leur partition mensuelle">
          {misplaced
            .map(
              (partition) =>
                `${partition.partition} : ${formatNumber(partition.rows, COUNT_DIGITS)} lignes`,
            )
            .join(" ; ")}
          . Créer les mois manquants (ADR-018 D4).
        </Notice>
      )}
    </Card>
  );
}
