import type { ReactNode } from "react";

import { formatDate, formatNumber } from "@/shared/i18n/format";
import type { AiDatasetResponse } from "@/shared/lib/api/generated/ai-service";
import { Card } from "@/shared/ui/Card";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Notice } from "@/shared/ui/Notice";

import { datasetContents, shortFingerprint } from "../utils/ai-datasets";
import { DatasetStateMark } from "./DatasetStateMark";
import { DatasetUsageModal } from "./DatasetUsageModal";

function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="text-text">{children}</dd>
    </div>
  );
}

function SourceLine({ source }: { source: AiDatasetResponse["sources"][number] }) {
  const details = [
    source.licence,
    source.rows === null ? null : `${formatNumber(source.rows, 0)} lignes`,
    source.retrievedAt === null ? null : `récupéré le ${formatDate(source.retrievedAt)}`,
  ].filter((detail) => detail !== null);
  return (
    <li className="flex flex-col">
      {source.url === null ? (
        <span>{source.name}</span>
      ) : (
        <a href={source.url} target="_blank" rel="noreferrer" className="underline">
          {source.name}
        </a>
      )}
      <span className="text-text-muted">{details.join(" ; ")}</span>
    </li>
  );
}

/** Un jeu de données des modèles d'IA : ce qu'il est, d'où il vient, ce qu'il nourrit (ADM-04). */
export function AiDatasetCard({ dataset }: { dataset: AiDatasetResponse }) {
  const contents = datasetContents(dataset);
  const [mainSource] = dataset.sources;
  return (
    <Card
      title={dataset.name}
      actions={
        <span className="flex items-center gap-3">
          <DatasetStateMark state={dataset.state} />
          {dataset.canBeExcluded && <DatasetUsageModal dataset={dataset} />}
        </span>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-text">{dataset.purpose}</p>
        {dataset.exclusionReason !== null && (
          <Notice tone="info" title="Écarté des prochains entraînements">
            {dataset.exclusionReason}
            {dataset.decidedAt !== null && ` (décidé le ${formatDate(dataset.decidedAt)})`}
          </Notice>
        )}
        {dataset.notes.map((note) => (
          <p key={note} className="text-sm font-medium text-warning-text">
            {note}
          </p>
        ))}
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
          <Fact label="Nature">{dataset.kind}</Fact>
          {contents !== null && <Fact label="Contenu">{contents}</Fact>}
          {mainSource !== undefined && <Fact label="Source principale">{mainSource.name}</Fact>}
          {dataset.updatedAt !== null && (
            <Fact label="Dernière mise à jour">{formatDate(dataset.updatedAt)}</Fact>
          )}
        </dl>
        <MoreDetails label="Préparation et sources">
          <dl className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Fact label="Nourrit">{dataset.usedBy.join(", ")}</Fact>
            {dataset.fingerprint !== null && (
              <Fact
                label={
                  <span className="inline-flex items-center gap-1">
                    Empreinte
                    <InfoBubble code="data-fingerprint" label="Empreinte d'un fichier" />
                  </span>
                }
              >
                <span className="font-numeric" title={dataset.fingerprint}>
                  {shortFingerprint(dataset.fingerprint)}
                </span>
              </Fact>
            )}
          </dl>
          <p className="text-sm text-text-muted">{dataset.transformation}</p>
          <ul className="flex flex-col gap-2 text-sm">
            {dataset.sources.map((source) => (
              <SourceLine key={source.name} source={source} />
            ))}
          </ul>
        </MoreDetails>
      </div>
    </Card>
  );
}
