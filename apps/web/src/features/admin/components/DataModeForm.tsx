import { zodResolver } from "@hookform/resolvers/zod";
import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { MODE_LABELS } from "@/features/markets/utils/labels";
import type { EngineSettingsResponse, MarketMode } from "@/shared/lib/api/generated/market-engine";
import { formatDate, formatPlainNumber } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { DateField } from "@/shared/ui/DateField";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { Modal } from "@/shared/ui/Modal";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useEngineSettings } from "../hooks/useEngineSettings";
import { formatDuration, replayedSessionSeconds } from "../utils/parameter-effects";
import { ChangeReview, type SettingChange } from "./ChangeReview";
import { EffectPreview } from "./EffectPreview";

const MODES: MarketMode[] = ["SIMULATED", "HISTORICAL_REPLAY", "REAL_DELAYED"];

const MODE_DESCRIPTIONS: Record<MarketMode, string> = {
  SIMULATED: "Prix produits par les modèles (GBM, Merton, Vasicek), au rythme des séances.",
  HISTORICAL_REPLAY:
    "Les journées réelles rejouées en accéléré depuis une date. Ouverture, extrêmes et clôture réels.",
  REAL_DELAYED:
    "Cours réels différés (Yahoo Finance, BCT). Obligations calculées sur les courbes officielles ; BTA et TUNINDEX simulés. Une source muette repasse au Simulé.",
};

/** Les bornes de la vitesse viennent du serveur : le formulaire refuse ce qu'il refuserait. */
function schemaFor(settings: EngineSettingsResponse) {
  const minimum = settings.minReplaySpeed;
  const maximum = settings.maxReplaySpeed;
  return z
    .object({
      mode: z.enum(MODES),
      replaySpeed: z
        .number({ error: "Indiquez une vitesse." })
        .int("Un nombre entier.")
        .min(minimum, `${formatPlainNumber(minimum)} au moins (temps réel).`)
        .max(maximum, `${formatPlainNumber(maximum)} au plus.`),
      replayStartDate: z.string(),
    })
    .refine((values) => values.mode !== "HISTORICAL_REPLAY" || values.replayStartDate !== "", {
      path: ["replayStartDate"],
      message: "Choisissez la date de départ du rejeu.",
    });
}
type ModeValues = z.infer<ReturnType<typeof schemaFor>>;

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

/** Ce qui change par rapport aux réglages en vigueur, pour la confirmation. */
function changesOf(settings: EngineSettingsResponse, values: ModeValues): SettingChange[] {
  const changes: SettingChange[] = [];
  if (values.mode !== settings.mode) {
    changes.push({
      label: "Mode des données",
      before: MODE_LABELS[settings.mode],
      after: MODE_LABELS[values.mode],
    });
  }
  if (values.replaySpeed !== settings.replaySpeed) {
    changes.push({
      label: "Vitesse du rejeu",
      before: `×${String(settings.replaySpeed)}`,
      after: `×${String(values.replaySpeed)}`,
    });
  }
  if (values.mode === "HISTORICAL_REPLAY" && values.replayStartDate !== settings.replayStartDate) {
    changes.push({
      label: "Date de départ du rejeu",
      before: settings.replayStartDate === null ? "aucune" : formatDate(settings.replayStartDate),
      after: formatDate(values.replayStartDate),
    });
  }
  return changes;
}

/**
 * Mode des données et rejeu (ADM-06, ADR-022 D11) : chaque mode expliqué, celui par défaut
 * signalé, la vitesse bornée avec l'aperçu de son effet, « Réinitialiser », puis confirmation.
 */
export function DataModeForm({ settings }: { settings: EngineSettingsResponse }) {
  const { update } = useEngineSettings();
  const notify = useToastStore((state) => state.notify);
  const form = useForm<ModeValues>({
    resolver: zodResolver(schemaFor(settings)),
    defaultValues: {
      mode: settings.mode,
      replaySpeed: settings.replaySpeed,
      replayStartDate: proposedReplayDate(settings),
    },
  });
  const [mode, replaySpeed] = useWatch({ control: form.control, name: ["mode", "replaySpeed"] });
  const [review, setReview] = useState<{ values: ModeValues; changes: SettingChange[] } | null>(
    null,
  );
  const [isUnchanged, setUnchanged] = useState(false);
  const errors = form.formState.errors;
  const isAtDefaults = mode === settings.defaultMode && replaySpeed === settings.defaultReplaySpeed;

  const check = form.handleSubmit((values) => {
    const changes = changesOf(settings, values);
    setUnchanged(changes.length === 0);
    if (changes.length > 0) {
      setReview({ values, changes });
    }
  });

  function confirm(values: ModeValues) {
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
          setReview(null);
          notify({
            tone: "success",
            title: "Mode des données appliqué",
            description: `${MODE_LABELS[values.mode]} : le fil des prix suit dans la seconde.`,
          });
        },
      },
    );
  }

  return (
    <form noValidate onSubmit={(event) => void check(event)} className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2 xl:[@media(max-height:800px)]:grid xl:[@media(max-height:800px)]:grid-cols-3">
        <legend className="mb-2 text-sm font-medium text-text">
          <span className="inline-flex items-center gap-1">
            Mode des données
            <InfoBubble code="data-mode" label="Mode des données" />
          </span>
        </legend>
        {MODES.map((option) => {
          const isAvailable = settings.availableModes.includes(option);
          return (
            <label
              key={option}
              className="flex min-w-0 gap-3 rounded-field border border-border px-3 py-2 has-checked:border-accent has-disabled:opacity-60 xl:[@media(max-height:800px)]:gap-2 xl:[@media(max-height:800px)]:px-2"
            >
              <input
                type="radio"
                value={option}
                disabled={!isAvailable}
                className="mt-1 size-4 shrink-0 accent-[var(--accent)]"
                {...form.register("mode")}
              />
              <span className="flex flex-col gap-1">
                <span className="font-medium text-text">
                  {MODE_LABELS[option]}
                  {option === settings.defaultMode && (
                    <span data-label-hint="" className="text-sm font-normal text-text-muted">
                      {" "}
                      · par défaut
                    </span>
                  )}
                </span>
                {/* La précision du choix, pas son libellé (règle n° 1, ADR-065 D4) */}
                <span data-label-hint="" className="text-sm text-text-muted">
                  {MODE_DESCRIPTIONS[option]}
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>
      {mode === "HISTORICAL_REPLAY" && (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Controller
              control={form.control}
              name="replayStartDate"
              render={({ field }) => (
                <DateField
                  label="Date de départ"
                  glossaryCode="historical-replay"
                  min={settings.replayAvailableFrom ?? undefined}
                  max={settings.replayAvailableTo ?? undefined}
                  hint={
                    settings.replayAvailableFrom === null || settings.replayAvailableTo === null
                      ? "Aucun historique disponible."
                      : `Historique de tous les instruments du ${formatDate(settings.replayAvailableFrom)} au ${formatDate(settings.replayAvailableTo)}.`
                  }
                  error={errors.replayStartDate?.message}
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                />
              )}
            />
            <TextField
              label="Vitesse du rejeu"
              glossaryCode="replay-speed"
              type="number"
              inputMode="numeric"
              min={settings.minReplaySpeed}
              max={settings.maxReplaySpeed}
              hint={`Secondes rejouées par seconde, de ${formatPlainNumber(settings.minReplaySpeed)} (temps réel) à ${formatPlainNumber(settings.maxReplaySpeed)} ; par défaut : ${formatPlainNumber(settings.defaultReplaySpeed)}.`}
              error={errors.replaySpeed?.message}
              {...form.register("replaySpeed", { valueAsNumber: true })}
            />
          </div>
          <EffectPreview
            text={
              Number.isFinite(replaySpeed) && replaySpeed >= settings.minReplaySpeed
                ? `une séance de New York (6 h 30) rejouée en ${formatDuration(replayedSessionSeconds(replaySpeed))}.`
                : null
            }
          />
        </div>
      )}
      {isUnchanged && (
        <p role="status" className="text-sm text-text-muted">
          Aucun changement : ces réglages sont déjà en vigueur.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit">Appliquer</Button>
        <Button
          type="button"
          variant="ghost"
          icon={<RotateCcw size={16} aria-hidden="true" />}
          disabled={isAtDefaults}
          onClick={() => {
            setUnchanged(false);
            form.setValue("mode", settings.defaultMode);
            form.setValue("replaySpeed", settings.defaultReplaySpeed);
          }}
        >
          Réinitialiser
        </Button>
      </div>
      <Modal
        open={review !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setReview(null);
            update.reset();
          }
        }}
        title="Appliquer ces réglages ?"
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setReview(null);
                update.reset();
              }}
            >
              Revenir
            </Button>
            <Button
              type="button"
              disabled={update.isPending}
              onClick={() => {
                if (review !== null) {
                  confirm(review.values);
                }
              }}
            >
              Confirmer
            </Button>
          </>
        }
      >
        {review !== null && (
          <div className="flex flex-col gap-3">
            <ChangeReview changes={review.changes} />
            {update.isError && <ProblemNotice problem={toProblem(update.error)} />}
          </div>
        )}
      </Modal>
    </form>
  );
}
