import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { DataModeBadge } from "@/features/markets/components/DataModeBadge";
import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";
import { MODE_LABELS } from "@/features/markets/utils/labels";
import { fallbackExplanation } from "@/features/markets/utils/real-delayed";
import type { EngineSettingsResponse, MarketMode } from "@/shared/lib/api/generated/market-engine";
import { formatDate, formatDateTime, formatTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useEngineSettings } from "../hooks/useEngineSettings";
import { ExecutionParametersCard } from "./ExecutionParametersCard";
import { ModelParametersCards } from "./ModelParametersCards";

const MIN_SPEED = 1;
const MAX_SPEED = 1000;

const MODE_DESCRIPTIONS: Record<MarketMode, string> = {
  SIMULATED:
    "Prix produits par les modèles mathématiques (GBM, Merton, Vasicek), au rythme des séances.",
  HISTORICAL_REPLAY:
    "L'historique journalier rejoué en accéléré, à partir d'une date : les prix suivent l'ouverture, le plus haut, le plus bas et la clôture réels de chaque journée.",
  REAL_DELAYED:
    "Mode par défaut. Cotations réelles de Yahoo Finance, différées selon la place, et cours officiels du dinar publiés par la Banque centrale de Tunisie ; les obligations et le TUNINDEX restent simulés. Si une source ne répond plus, ses instruments repassent au mode Simulé.",
};

const settingsSchema = z
  .object({
    mode: z.enum(["SIMULATED", "HISTORICAL_REPLAY", "REAL_DELAYED"]),
    replaySpeed: z
      .number({ error: "Indiquez une vitesse." })
      .int("Un nombre entier.")
      .min(MIN_SPEED, "1 au moins (temps réel).")
      .max(MAX_SPEED, "1000 au plus."),
    replayStartDate: z.string(),
  })
  .refine((values) => values.mode !== "HISTORICAL_REPLAY" || values.replayStartDate !== "", {
    path: ["replayStartDate"],
    message: "Choisissez la date de départ du rejeu.",
  });
type SettingsValues = z.infer<typeof settingsSchema>;

/**
 * Date de départ proposée : celle enregistrée si elle est encore dans l'historique disponible,
 * sinon la première date possible (l'historique ou ses bornes ont pu changer depuis).
 */
function proposedReplayDate(settings: EngineSettingsResponse): string {
  const from = settings.replayAvailableFrom;
  const to = settings.replayAvailableTo;
  const saved = settings.replayStartDate;
  const isStillPossible =
    saved !== null && (from === null || saved >= from) && (to === null || saved <= to);
  return isStillPossible ? saved : (from ?? "");
}

function SettingsForm({ settings }: { settings: EngineSettingsResponse }) {
  const { update } = useEngineSettings();
  const notify = useToastStore((state) => state.notify);
  const form = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      mode: settings.mode,
      replaySpeed: settings.replaySpeed,
      replayStartDate: proposedReplayDate(settings),
    },
  });
  const mode = useWatch({ control: form.control, name: "mode" });
  const errors = form.formState.errors;

  const submit = form.handleSubmit((values) => {
    update.mutate(
      {
        data: {
          mode: values.mode,
          replaySpeed: values.replaySpeed,
          replayStartDate:
            values.mode === "HISTORICAL_REPLAY" ? values.replayStartDate : settings.replayStartDate,
          version: settings.version,
        },
      },
      {
        onSuccess: () => {
          notify({
            tone: "success",
            title: "Mode des données appliqué",
            description: `${MODE_LABELS[values.mode]} : le fil des prix suit dans la seconde.`,
          });
        },
      },
    );
  });

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-medium text-text">
          <span className="inline-flex items-center gap-1">
            Mode des données
            <InfoBubble code="data-mode" label="Mode des données" />
          </span>
        </legend>
        {(["SIMULATED", "HISTORICAL_REPLAY", "REAL_DELAYED"] as const).map((option) => {
          const isAvailable = settings.availableModes.includes(option);
          return (
            <label
              key={option}
              className="flex gap-3 rounded-field border border-border p-3 has-checked:border-accent has-disabled:opacity-60"
            >
              <input
                type="radio"
                value={option}
                disabled={!isAvailable}
                className="mt-1 size-4 accent-[var(--accent)]"
                {...form.register("mode")}
              />
              <span className="flex flex-col gap-1">
                <span className="font-medium text-text">{MODE_LABELS[option]}</span>
                <span className="text-sm text-text-muted">{MODE_DESCRIPTIONS[option]}</span>
              </span>
            </label>
          );
        })}
      </fieldset>
      {mode === "HISTORICAL_REPLAY" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label="Date de départ"
            glossaryCode="historical-replay"
            type="date"
            min={settings.replayAvailableFrom ?? undefined}
            max={settings.replayAvailableTo ?? undefined}
            hint={
              settings.replayAvailableFrom === null || settings.replayAvailableTo === null
                ? "Aucun historique disponible."
                : `Historique de tous les instruments du ${formatDate(settings.replayAvailableFrom)} au ${formatDate(settings.replayAvailableTo)}.`
            }
            error={errors.replayStartDate?.message}
            {...form.register("replayStartDate")}
          />
          <TextField
            label="Vitesse du rejeu"
            glossaryCode="replay-speed"
            type="number"
            inputMode="numeric"
            min={MIN_SPEED}
            max={MAX_SPEED}
            hint="Secondes rejouées par seconde : 1 = temps réel ; 60 = une minute par seconde ; 1000 = une séance de New York (6 h 30) en 23 secondes."
            error={errors.replaySpeed?.message}
            {...form.register("replaySpeed", { valueAsNumber: true })}
          />
        </div>
      )}
      {update.isError && <ProblemNotice problem={toProblem(update.error)} />}
      <Button type="submit" disabled={update.isPending} className="self-start">
        Appliquer
      </Button>
    </form>
  );
}

function CurrentMode({ settings }: { settings: EngineSettingsResponse }) {
  const { status } = useMarketFeedStatus();
  const timezone = usePreferencesStore((state) => state.timezone);
  const fallback = fallbackExplanation(status?.realDelayed, timezone);
  return (
    <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
      <div>
        <dt className="text-text-muted">Mode actif, visible par tous</dt>
        <dd className="mt-1">
          {status === null ? MODE_LABELS[settings.mode] : <DataModeBadge status={status} />}
        </dd>
      </div>
      <div>
        <dt className="text-text-muted">Dernière modification</dt>
        <dd className="mt-1 font-numeric text-text">
          {formatDateTime(settings.updatedAt, timezone)}
        </dd>
      </div>
      {status?.realDelayed != null && (
        <div className="sm:col-span-2">
          <dt className="text-text-muted">Fournisseurs des cotations réelles</dt>
          <dd className="mt-1 text-text">
            <ul aria-label="Fournisseurs des cotations réelles" className="flex flex-col gap-1">
              {status.realDelayed.providers.map((provider) => (
                <li key={provider.provider}>
                  {provider.name}
                  {provider.lastSuccessAt === null
                    ? " : aucune réponse pour l'instant"
                    : ` : dernière réponse à ${formatDateTime(provider.lastSuccessAt, timezone)}`}
                  {provider.fallbackReason !== null && (
                    <span className="text-warning-text">
                      {" "}
                      ; repli de ses instruments sur le mode Simulé
                      {provider.retryAt !== null &&
                        `, prochain essai à ${formatTime(new Date(provider.retryAt), timezone)}`}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {fallback !== null && <p className="mt-1 text-warning-text">{fallback}</p>}
          </dd>
        </div>
      )}
    </dl>
  );
}

/**
 * Paramètres de simulation (ADM-06) : le mode des données du moteur de marché, le rejeu historique,
 * l'état du fournisseur en Réel différé, puis les paramètres des modèles de prix (volatilités,
 * dérives, sauts, courbes des taux). Chaque changement est inscrit au journal d'audit.
 */
export function SimulationSettingsPage() {
  const { settings, isLoading, error, retry } = useEngineSettings();
  const problem = error === null ? null : toProblem(error);
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header>
        <h1 className="text-2xl">Quelles données font bouger les marchés ?</h1>
        <p className="mt-2 text-text-muted">
          Le mode choisi s'applique à toute la plateforme dans la seconde ; chaque changement est
          inscrit au journal d'audit.
        </p>
      </header>
      {isLoading && <Skeleton className="h-64 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {settings !== null && (
        <>
          <Card title="Mode actuel">
            <CurrentMode settings={settings} />
          </Card>
          <Card title="Changer de mode">
            {/* Recréé à chaque nouvelle version : le formulaire repart des réglages enregistrés */}
            <SettingsForm key={settings.version} settings={settings} />
          </Card>
          <ModelParametersCards />
          <ExecutionParametersCard />
        </>
      )}
    </div>
  );
}
