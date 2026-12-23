import { zodResolver } from "@hookform/resolvers/zod";
import { BellRing, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import type { PriceAlertRequestDirection } from "@/shared/lib/api/generated/core-api";
import { formatDateTime, formatPlainNumber } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";

import { usePriceAlerts } from "../hooks/usePriceAlerts";

const DIRECTION_LABELS: Record<PriceAlertRequestDirection, string> = {
  ABOVE: "Au-dessus de",
  BELOW: "Au-dessous de",
};

const alertSchema = z.object({
  direction: z.enum(["ABOVE", "BELOW"]),
  threshold: z
    .string()
    .trim()
    .regex(/^\d+([.,]\d{1,8})?$/, { error: "Un prix positif, par exemple 187,5." }),
});
type AlertValues = z.infer<typeof alertSchema>;

interface PriceAlertCardProps {
  symbol: string;
  currency: string;
}

/**
 * Alerte de prix d'un instrument (EXT-53, ADR-052 D4) : se déclenche une fois quand le cours passe le
 * seuil, puis s'éteint ; la notification arrive dans la cloche.
 */
export function PriceAlertCard({ symbol, currency }: PriceAlertCardProps) {
  const { alerts, isLoading, isError, retry, create, isCreating, createProblem, remove } =
    usePriceAlerts();
  const form = useForm<AlertValues>({
    resolver: zodResolver(alertSchema),
    defaultValues: { direction: "ABOVE", threshold: "" },
  });
  const mine = (alerts ?? []).filter((alert) => alert.symbol === symbol);
  const onSubmit = form.handleSubmit(async ({ direction, threshold }) => {
    const isCreated = await create({
      symbol,
      direction,
      threshold: Number(threshold.replace(",", ".")),
    });
    if (isCreated) {
      form.reset({ direction, threshold: "" });
    }
  });
  return (
    <Card
      title="Alerte de prix"
      glossaryCode="price-alert"
      // Description derrière ⓘ : une seule bulle avec le glossaire, pas deux côte à côte (ADR-102 D8)
      hasSingleBubble
      description="Une notification quand le cours passe votre seuil. Elle sonne une fois."
    >
      <form
        noValidate
        onSubmit={(event) => void onSubmit(event)}
        className="flex flex-wrap items-end gap-3"
      >
        <div className="min-w-0 w-full sm:w-44 xl:[@media(max-height:740px)]:w-full">
          <SelectField
            label="Seuil de prix"
            options={(["ABOVE", "BELOW"] as const).map((value) => ({
              value,
              label: DIRECTION_LABELS[value],
            }))}
            {...form.register("direction")}
          />
        </div>
        <div className="min-w-0 w-full sm:w-40 xl:[@media(max-height:740px)]:w-full">
          <TextField
            label={`Seuil (${currency})`}
            inputMode="decimal"
            autoComplete="off"
            error={form.formState.errors.threshold?.message}
            {...form.register("threshold")}
          />
        </div>
        <Button
          type="submit"
          variant="secondary"
          disabled={isCreating}
          icon={<BellRing size={16} aria-hidden="true" />}
        >
          Créer l'alerte
        </Button>
      </form>
      {createProblem !== null && (
        <div className="mt-3">
          <ProblemNotice problem={createProblem} />
        </div>
      )}
      <div className="mt-4">
        {isLoading && <Skeleton className="h-12 w-full" />}
        {isError && (
          <ErrorState message="Vos alertes n'ont pas pu être chargées." onRetry={retry} />
        )}
        {alerts !== null && mine.length === 0 && (
          <p className="text-sm text-text-muted">Aucune alerte sur {symbol}.</p>
        )}
        {mine.length > 0 && (
          <ul
            aria-label={`Alertes de prix sur ${symbol}`}
            className="flex flex-col divide-y divide-border"
          >
            {mine.map((alert) => (
              <li
                key={alert.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
              >
                <span>
                  {DIRECTION_LABELS[alert.direction]}{" "}
                  <span className="font-mono tabular-nums">
                    {formatPlainNumber(alert.threshold, 8)} {currency}
                  </span>
                </span>
                {alert.triggeredAt === null ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 size={16} aria-hidden="true" />}
                    onClick={() => {
                      remove(alert.id);
                    }}
                  >
                    Retirer
                  </Button>
                ) : (
                  <span className="text-text-muted">
                    Déclenchée le {formatDateTime(alert.triggeredAt)}
                    {alert.triggerPrice !== null && (
                      <>
                        {" "}
                        à{" "}
                        <span className="font-mono tabular-nums">
                          {formatPlainNumber(alert.triggerPrice, 8)} {currency}
                        </span>
                      </>
                    )}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
