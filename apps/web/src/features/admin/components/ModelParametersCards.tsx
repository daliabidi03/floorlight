import { useState } from "react";

import { ASSET_CLASS_LABELS, ASSET_CLASSES } from "@/features/markets/utils/labels";
import type {
  CurveParametersResponse,
  InstrumentParametersResponse,
  ParameterValue,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { normalizeForSearch } from "@/shared/lib/search-text";
import { Card } from "@/shared/ui/Card";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Tabs } from "@/shared/ui/Tabs";
import { TextField } from "@/shared/ui/TextField";

import { useModelParameters } from "../hooks/useModelParameters";
import { MODEL_LABELS, PARAMETER_DISPLAY, formatParameter } from "../utils/model-parameters";
import { CurveParametersModal } from "./CurveParametersModal";
import { InstrumentParametersModal } from "./InstrumentParametersModal";

/** 25 lignes par page ; la recherche amène un instrument parmi les 956 actions (ADR-016). */
const PAGE_SIZE = 25;

function matches(instrument: InstrumentParametersResponse, needle: string): boolean {
  return (
    needle === "" ||
    normalizeForSearch(instrument.symbol).includes(needle) ||
    normalizeForSearch(instrument.name).includes(needle)
  );
}

function ParameterList({
  parameters,
  currency,
}: {
  parameters: ParameterValue[];
  currency: string;
}) {
  return (
    <ul className="flex flex-col gap-0.5">
      {parameters.map(({ name, value }) => (
        <li key={name} className="whitespace-nowrap">
          <span className="text-text-muted">{PARAMETER_DISPLAY[name].label} : </span>
          <span className="font-numeric">{formatParameter(name, value, currency)}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Paramètres des modèles de prix (ADM-06) : volatilités, dérives et sauts de chaque instrument,
 * dynamique des courbes des taux. Chaque réglage est suivi par le fil dans la seconde, et audité.
 */
export function ModelParametersCards() {
  const { parameters, isLoading, error, retry } = useModelParameters();
  const [query, setQuery] = useState("");

  if (isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }
  if (error !== null || parameters === null) {
    const problem = toProblem(error);
    return (
      <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={retry} />
    );
  }

  const limits = parameters.limits;

  /** Colonnes d'une classe d'actifs : une par paramètre de ses modèles, dans l'ordre reçu. */
  function instrumentColumns(
    instruments: InstrumentParametersResponse[],
  ): DataTableColumn<InstrumentParametersResponse>[] {
    const names = [
      ...new Set(instruments.flatMap((item) => item.parameters.map(({ name }) => name))),
    ];
    return [
      {
        key: "instrument",
        header: "Instrument",
        sortValue: (item) => item.name,
        render: (item) => (
          <span className="flex flex-col">
            <span className="font-medium text-text">{item.name}</span>
            <span className="font-numeric text-xs text-text-muted">{item.symbol}</span>
          </span>
        ),
      },
      ...names.map((name): DataTableColumn<InstrumentParametersResponse> => ({
        key: name,
        header: PARAMETER_DISPLAY[name].label,
        isNumeric: true,
        render: (item) => {
          const parameter = item.parameters.find((candidate) => candidate.name === name);
          return parameter === undefined ? (
            "—"
          ) : (
            <span className="whitespace-nowrap">
              {formatParameter(name, parameter.value, item.currency)}
            </span>
          );
        },
      })),
      {
        key: "action",
        header: "Action",
        render: (item) =>
          item.parameters.length === 0 ? (
            <span className="text-text-muted">
              Suit la courbe des taux en {item.currency} : réglez-la ci-dessous
            </span>
          ) : (
            <InstrumentParametersModal instrument={item} limits={limits} />
          ),
      },
    ];
  }

  const needle = normalizeForSearch(query);
  const tabs = ASSET_CLASSES.map((assetClass) => ({
    assetClass,
    instruments: parameters.instruments.filter(
      (item) => item.assetClass === assetClass && matches(item, needle),
    ),
  })).filter((tab) => tab.instruments.length > 0);

  const curveColumns: DataTableColumn<CurveParametersResponse>[] = [
    {
      key: "currency",
      header: "Devise",
      render: (curve) => <span className="font-numeric">{curve.currency}</span>,
    },
    {
      key: "parameters",
      header: "Paramètres",
      render: (curve) => <ParameterList parameters={curve.parameters} currency={curve.currency} />,
    },
    {
      key: "action",
      header: "Action",
      render: (curve) => <CurveParametersModal curve={curve} limits={limits} />,
    },
  ];

  return (
    <>
      <Card title="Modèles de prix des instruments">
        <p className="mb-4 text-sm text-text-muted">
          Utilisés par les modes Simulé et Réel différé (obligations, repli). Le modèle de chaque
          instrument est fixe ; ses paramètres se règlent ici.
        </p>
        {parameters.instruments.length > 0 && (
          <div className="mb-4 w-full max-w-xs">
            <TextField
              label="Rechercher un instrument"
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
              placeholder="Symbole ou nom : KO, Airbus…"
            />
          </div>
        )}
        {parameters.instruments.length === 0 && (
          <EmptyState
            title="Aucun instrument actif"
            description="Les instruments archivés ne sont plus simulés : réactivez-en un dans « Données de marché et actualités »."
          />
        )}
        {parameters.instruments.length > 0 && tabs.length === 0 && (
          <EmptyState
            title="Aucun instrument ne correspond"
            description="Essayez un symbole (KO) ou une partie du nom (Coca)."
          />
        )}
        {tabs.length > 0 && (
          <Tabs
            // Une recherche qui retire l'onglet ouvert rouvre le premier onglet restant
            key={tabs.map((tab) => tab.assetClass).join(",")}
            label="Classes d'actifs"
            items={tabs.map(({ assetClass, instruments }) => {
              const label = ASSET_CLASS_LABELS[assetClass].plural;
              return {
                value: assetClass,
                label: `${label} (${String(instruments.length)})`,
                content: (
                  <div className="flex flex-col gap-3">
                    <p className="text-sm text-text-muted">
                      Modèle :{" "}
                      {[...new Set(instruments.map((item) => MODEL_LABELS[item.model]))].join(", ")}
                    </p>
                    <DataTable
                      caption={`Paramètres des modèles de prix : ${label}`}
                      columns={instrumentColumns(instruments)}
                      rows={instruments}
                      getRowId={(item) => item.symbol}
                      pageSize={PAGE_SIZE}
                      emptyState={null}
                    />
                  </div>
                ),
              };
            })}
          />
        )}
      </Card>
      <Card title="Courbes des taux des obligations">
        <p className="mb-4 text-sm text-text-muted">
          Le prix de chaque obligation se déduit de la courbe des taux de sa devise.
        </p>
        <DataTable
          caption="Dynamique des courbes des taux"
          columns={curveColumns}
          rows={parameters.curves}
          getRowId={(curve) => curve.currency}
          pageSize={PAGE_SIZE}
          emptyState={
            <EmptyState
              title="Aucune courbe des taux"
              description="Aucune obligation n'est simulée : ajoutez-en une dans « Données de marché et actualités », sa courbe apparaîtra ici."
            />
          }
        />
      </Card>
    </>
  );
}
