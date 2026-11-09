import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { formatNumber } from "@/shared/i18n/format";
import type { ManagedLevelResponse } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";
import { TextField } from "@/shared/ui/TextField";

import { useGameRoomChanges } from "../hooks/useGamePlayers";

// Les bornes du serveur (market-engine, EXT-49) : le serveur les revérifie de toute façon
const MIN_LOSS_PERCENT = 2;
const MAX_LOSS_PERCENT = 50;
const MIN_CAPITAL = 1_000;
const MAX_CAPITAL = 10_000_000;
const MIN_SESSIONS = 10;
const MAX_SESSIONS = 60;
const PERCENT = 100;

/** Champ facultatif : vide, la valeur du scénario s'applique. */
function optionalNumber(minimum: number, maximum: number, message: string) {
  return z
    .string()
    .trim()
    .refine((text) => {
      if (text === "") {
        return true;
      }
      const value = Number(text.replace(/\s/g, "").replace(",", "."));
      return Number.isFinite(value) && value >= minimum && value <= maximum;
    }, message);
}

const settingsSchema = z.object({
  isEnabled: z.boolean(),
  lossPercent: z
    .string()
    .trim()
    .refine(
      (text) => {
        const value = Number(text.replace(",", "."));
        return Number.isFinite(value) && value >= MIN_LOSS_PERCENT && value <= MAX_LOSS_PERCENT;
      },
      `De ${String(MIN_LOSS_PERCENT)} à ${String(MAX_LOSS_PERCENT)} %.`,
    ),
  capital: optionalNumber(MIN_CAPITAL, MAX_CAPITAL, "De 1 000 à 10 000 000 USD, ou vide."),
  sessions: optionalNumber(MIN_SESSIONS, MAX_SESSIONS, "De 10 à 60 séances, ou vide."),
});
type SettingsValues = z.infer<typeof settingsSchema>;

function parsed(text: string): number {
  return Number(text.replace(/\s/g, "").replace(",", "."));
}

/** Régler un niveau (EXT-49) : activé ou non, perte autorisée, capital et durée. */
export function GameLevelSettingsModal({
  level,
  onClose,
}: {
  level: ManagedLevelResponse;
  onClose: () => void;
}) {
  const changes = useGameRoomChanges();
  const form = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      isEnabled: level.isEnabled,
      lossPercent: String(Math.round(level.maxDrawdown * PERCENT)),
      capital: level.capital === null ? "" : String(Number(level.capital)),
      sessions: level.sessionCount === null ? "" : String(level.sessionCount),
    },
  });
  const errors = form.formState.errors;
  const submit = form.handleSubmit((values) => {
    changes.updateLevel(
      level.code,
      {
        isEnabled: values.isEnabled,
        maxDrawdown: parsed(values.lossPercent) / PERCENT,
        capital: values.capital === "" ? null : String(parsed(values.capital)),
        sessionCount: values.sessions === "" ? null : parsed(values.sessions),
      },
      onClose,
    );
  });
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      title={`Régler le niveau ${String(level.position)} : ${level.title}`}
      description="Les parties déjà commencées gardent leurs réglages ; les suivantes prennent les nouveaux."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="game-level-settings" disabled={changes.isSaving}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form
        id="game-level-settings"
        className="flex flex-col gap-4"
        onSubmit={(event) => void submit(event)}
      >
        {changes.problem !== null && (
          <Notice tone="error" title="Réglage refusé">
            {changes.problem}
          </Notice>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-accent" {...form.register("isEnabled")} />
          Niveau activé (désactivé, il est fermé à tous les joueurs)
        </label>
        <TextField
          label="Perte autorisée depuis le plus haut (%)"
          inputMode="decimal"
          error={errors.lossPercent?.message}
          {...form.register("lossPercent")}
        />
        <TextField
          label="Capital de départ (USD)"
          hint={`Vide : ${formatNumber(level.scenarioCapital, 0)} USD, celui du scénario.`}
          inputMode="numeric"
          error={errors.capital?.message}
          {...form.register("capital")}
        />
        <TextField
          label="Durée (séances)"
          hint={
            level.isDurationFixed
              ? `${String(level.scenarioSessionCount)} séances : une crise réelle garde sa durée, ses séances sont celles qui ont eu lieu.`
              : `Vide : ${String(level.scenarioSessionCount)} séances, celle du scénario.`
          }
          inputMode="numeric"
          disabled={level.isDurationFixed}
          error={errors.sessions?.message}
          {...form.register("sessions")}
        />
      </form>
    </Modal>
  );
}
