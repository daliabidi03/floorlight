import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { ASSET_CLASS_LABELS, ASSET_CLASSES, SECTOR_OPTIONS } from "@/features/markets/utils/labels";
import {
  type AssetClass,
  type AssetClassMarketsResponse,
  type InstrumentCreate,
  Sector,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useAddInstrument } from "../hooks/useManagedInstruments";
import { rateFromPercent } from "../utils/instrument-admin";

/** Pas de cotation proposé par classe : le centime, le millième d'une obligation… */
const DEFAULT_TICK: Record<AssetClass, string> = {
  EQUITY: "0.01",
  BOND: "0.001",
  COMMODITY: "0.01",
  FOREX: "0.00001",
  INDEX: "0.01",
};
/** Exemple de symbole, par classe. */
const SYMBOL_HINT: Record<AssetClass, string> = {
  EQUITY: "Ex. OR pour L'Oréal.",
  BOND: "Ex. BUND-2030 : l'émetteur et l'échéance.",
  COMMODITY: "Ex. ZW pour le blé.",
  FOREX: "Les deux devises accolées, ex. GBPJPY.",
  INDEX: "Ex. N225 pour le Nikkei 225.",
};
const COUPON_FREQUENCIES = ["1", "2", "4"];
const MAX_TEXT = 80;

const instrumentSchema = z
  .object({
    assetClass: z.enum(["EQUITY", "BOND", "COMMODITY", "FOREX", "INDEX"]),
    marketCode: z.string().min(1, "Choisissez la place de cotation."),
    symbol: z
      .string()
      .regex(/^[A-Z0-9][A-Z0-9-]{0,19}$/, "Majuscules, chiffres et tirets, 20 caractères au plus."),
    name: z.string().trim().min(1, "Indiquez le nom.").max(MAX_TEXT, "80 caractères au plus."),
    description: z.string().trim().min(1, "Décrivez l'instrument en une phrase."),
    tickSize: z.number({ error: "Indiquez le pas." }).positive("Un pas positif."),
    lotSize: z.number({ error: "Indiquez le lot." }).positive("Un lot positif."),
    referencePrice: z.number().positive("Un prix positif.").optional(),
    historySymbol: z
      .string()
      .trim()
      .regex(/^([A-Z0-9.=^-]{1,20})?$/, "Ex. NESN.SW, GBPJPY=X, CL=F."),
    // Un des 11 secteurs communs (ADR-016 D3), choisi dans la liste
    sector: z.union([z.enum(Sector), z.literal("")]),
    unit: z.string().trim().max(MAX_TEXT),
    baseCurrency: z.string(),
    quoteCurrency: z.string(),
    issuer: z.string().trim().max(MAX_TEXT),
    issuerCountry: z
      .string()
      .trim()
      .regex(/^([A-Z]{2})?$/, "Deux lettres, ex. DE."),
    couponPercent: z.number().min(0).max(20, "20 % au plus.").optional(),
    maturityDate: z.string(),
    couponFrequency: z.string(),
    creditSpreadBps: z.number().int("Un nombre entier.").min(0).max(2000).optional(),
  })
  .superRefine((values, context) => {
    const require = (condition: boolean, path: string, message: string) => {
      if (!condition) {
        context.addIssue({ code: "custom", path: [path], message });
      }
    };
    if (values.assetClass !== "BOND") {
      require(values.referencePrice !== undefined, "referencePrice", "Indiquez le prix de départ.");
    }
    if (values.assetClass === "EQUITY") {
      require(values.sector !== "", "sector", "Choisissez le secteur.");
    }
    if (values.assetClass === "COMMODITY") {
      require(values.unit !== "", "unit", "Indiquez l'unité, ex. baril.");
    }
    if (values.assetClass === "BOND") {
      require(values.issuer !== "", "issuer", "Indiquez l'émetteur.");
      require(values.couponPercent !== undefined, "couponPercent", "Indiquez le coupon.");
      require(values.maturityDate !== "", "maturityDate", "Indiquez l'échéance.");
    }
  });
type InstrumentValues = z.infer<typeof instrumentSchema>;

/** Corps de la requête : seuls les champs de la classe choisie sont envoyés. */
function toRequest(values: InstrumentValues): InstrumentCreate {
  const common = {
    symbol: values.symbol,
    name: values.name,
    assetClass: values.assetClass,
    marketCode: values.marketCode,
    tickSize: String(values.tickSize),
    lotSize: String(values.lotSize),
    description: values.description,
    historySymbol: values.historySymbol === "" ? null : values.historySymbol,
  };
  const price = values.referencePrice === undefined ? null : String(values.referencePrice);
  switch (values.assetClass) {
    case "EQUITY":
      return {
        ...common,
        referencePrice: price,
        terms: { sector: values.sector === "" ? null : values.sector },
      };
    case "COMMODITY":
      return { ...common, referencePrice: price, terms: { unit: values.unit } };
    case "FOREX":
      return {
        ...common,
        referencePrice: price,
        terms: { baseCurrency: values.baseCurrency, quoteCurrency: values.quoteCurrency },
      };
    case "INDEX":
      return { ...common, referencePrice: price, terms: {} };
    case "BOND":
      return {
        ...common,
        referencePrice: null,
        terms: {
          issuer: values.issuer,
          issuerCountry: values.issuerCountry === "" ? null : values.issuerCountry,
          couponRate: rateFromPercent(values.couponPercent ?? 0),
          maturityDate: values.maturityDate,
          couponFrequency: Number(values.couponFrequency),
          creditSpreadBps: values.creditSpreadBps ?? 0,
        },
      };
  }
}

/** `valueAsNumber` donne NaN pour un champ vide : il devient « non saisi ». */
const optionalNumber = {
  setValueAs: (value: string) => (value === "" ? undefined : Number(value)),
};

interface InstrumentCreateModalProps {
  markets: AssetClassMarketsResponse[];
  pairCurrencies: string[];
}

/**
 * Ajout d'un instrument (ADM-02, ADR-007 D20) : la place donne la devise ; le modèle de prix de
 * la classe et 5 ans d'historique synthétique sont créés ; une obligation est pricée sur la courbe
 * des taux de sa devise.
 */
export function InstrumentCreateModal({ markets, pairCurrencies }: InstrumentCreateModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const add = useAddInstrument();
  const notify = useToastStore((state) => state.notify);
  const marketsOf = (assetClass: AssetClass) =>
    markets.find((item) => item.assetClass === assetClass)?.markets ?? [];
  const form = useForm<InstrumentValues>({
    resolver: zodResolver(instrumentSchema),
    defaultValues: {
      assetClass: "EQUITY",
      marketCode: marketsOf("EQUITY")[0]?.code ?? "",
      symbol: "",
      name: "",
      description: "",
      tickSize: Number(DEFAULT_TICK.EQUITY),
      lotSize: 1,
      historySymbol: "",
      sector: "",
      unit: "",
      baseCurrency: pairCurrencies[0] ?? "",
      quoteCurrency: pairCurrencies[1] ?? "",
      issuer: "",
      issuerCountry: "",
      maturityDate: "",
      couponFrequency: "1",
    },
  });
  const assetClass = useWatch({ control: form.control, name: "assetClass" });
  const marketCode = useWatch({ control: form.control, name: "marketCode" });
  const quoteCurrency = useWatch({ control: form.control, name: "quoteCurrency" });
  const errors = form.formState.errors;
  const classMarkets = marketsOf(assetClass);
  const currency =
    assetClass === "FOREX"
      ? quoteCurrency
      : (classMarkets.find((market) => market.code === marketCode)?.currency ?? "");

  const submit = form.handleSubmit((values) => {
    add.mutate(
      { data: toRequest(values) },
      {
        onSuccess: (response) => {
          notify({
            tone: "success",
            title: "Instrument ajouté",
            description: `${values.name} : coté dans la seconde, avec 5 ans d'historique synthétique.`,
          });
          if (response.status === 201) {
            form.reset();
          }
          setIsOpen(false);
        },
      },
    );
  });

  return (
    <Modal
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        add.reset();
      }}
      title="Ajouter un instrument"
      description="Le modèle de prix de sa classe est créé avec lui ; ses paramètres se règlent ensuite dans Paramètres de simulation. Ses caractéristiques financières ne changent plus ensuite."
      trigger={<Button icon={<Plus size={16} aria-hidden="true" />}>Ajouter un instrument</Button>}
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            label="Classe d'actifs"
            options={ASSET_CLASSES.map((value) => ({
              value,
              label: ASSET_CLASS_LABELS[value].singular,
            }))}
            {...form.register("assetClass", {
              onChange: (event: { target: { value: AssetClass } }) => {
                const chosen = event.target.value;
                form.setValue("marketCode", marketsOf(chosen)[0]?.code ?? "");
                form.setValue("tickSize", Number(DEFAULT_TICK[chosen]));
              },
            })}
          />
          <SelectField
            label="Place de cotation"
            options={classMarkets.map((market) => ({
              value: market.code,
              label: market.currency === null ? market.name : `${market.name} (${market.currency})`,
            }))}
            {...form.register("marketCode")}
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label="Symbole"
            hint={SYMBOL_HINT[assetClass]}
            error={errors.symbol?.message}
            {...form.register("symbol")}
          />
          <TextField label="Nom" error={errors.name?.message} {...form.register("name")} />
        </div>
        <TextField
          label="Description"
          hint="Une phrase pour l'apprenant, affichée sur la fiche."
          error={errors.description?.message}
          {...form.register("description")}
        />
        {assetClass === "EQUITY" && (
          <SelectField
            label="Secteur"
            glossaryCode="sector"
            options={[{ value: "", label: "Choisissez un secteur" }, ...SECTOR_OPTIONS]}
            error={errors.sector?.message}
            {...form.register("sector")}
          />
        )}
        {assetClass === "COMMODITY" && (
          <TextField
            label="Unité de cotation"
            hint="Ex. baril, once, boisseau."
            error={errors.unit?.message}
            {...form.register("unit")}
          />
        )}
        {assetClass === "FOREX" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label="Devise de base"
              options={pairCurrencies.map((value) => ({ value, label: value }))}
              {...form.register("baseCurrency")}
            />
            <SelectField
              label="Devise de cotation"
              options={pairCurrencies.map((value) => ({ value, label: value }))}
              {...form.register("quoteCurrency")}
            />
          </div>
        )}
        {assetClass === "BOND" && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label="Émetteur"
                error={errors.issuer?.message}
                {...form.register("issuer")}
              />
              <TextField
                label="Pays de l'émetteur (facultatif)"
                hint="Deux lettres, ex. DE : ses notations s'affichent."
                error={errors.issuerCountry?.message}
                {...form.register("issuerCountry")}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <TextField
                label="Coupon annuel (%)"
                type="number"
                step="any"
                inputMode="decimal"
                error={errors.couponPercent?.message}
                {...form.register("couponPercent", optionalNumber)}
              />
              <TextField
                label="Échéance"
                type="date"
                error={errors.maturityDate?.message}
                {...form.register("maturityDate")}
              />
              <SelectField
                label="Coupons par an"
                options={COUPON_FREQUENCIES.map((value) => ({ value, label: value }))}
                {...form.register("couponFrequency")}
              />
            </div>
            <TextField
              label="Écart de crédit (points de base, facultatif)"
              type="number"
              inputMode="numeric"
              hint="0 pour un État de la courbe ; 100 = 1 % de rendement en plus."
              error={errors.creditSpreadBps?.message}
              {...form.register("creditSpreadBps", optionalNumber)}
            />
          </>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <TextField
            label="Pas de cotation"
            type="number"
            step="any"
            inputMode="decimal"
            error={errors.tickSize?.message}
            {...form.register("tickSize", { valueAsNumber: true })}
          />
          <TextField
            label="Lot"
            type="number"
            step="any"
            inputMode="decimal"
            error={errors.lotSize?.message}
            {...form.register("lotSize", { valueAsNumber: true })}
          />
          {assetClass !== "BOND" && (
            <TextField
              label={`Prix de départ${currency === "" ? "" : ` (${currency})`}`}
              type="number"
              step="any"
              inputMode="decimal"
              error={errors.referencePrice?.message}
              {...form.register("referencePrice", optionalNumber)}
            />
          )}
        </div>
        {assetClass === "BOND" && (
          <p className="text-sm text-text-muted">
            Prix de départ : calculé sur la courbe des taux de sa devise ({currency}).
          </p>
        )}
        <TextField
          label="Symbole chez Yahoo Finance (facultatif)"
          hint="Pour l'historique réel (import) et le mode Réel différé."
          error={errors.historySymbol?.message}
          {...form.register("historySymbol")}
        />
        {add.isError && <ProblemNotice problem={toProblem(add.error)} />}
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setIsOpen(false);
            }}
          >
            Annuler
          </Button>
          <Button type="submit" disabled={add.isPending}>
            Ajouter
          </Button>
        </div>
      </form>
    </Modal>
  );
}
