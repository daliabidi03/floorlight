import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { useInstrumentCatalogue } from "@/features/markets/hooks/useInstrumentCatalogue";
import { NEWS_THEME_LABELS, NEWS_ZONE_LABELS } from "@/features/markets/utils/news";
import {
  FeedLanguage,
  type NewsFeedResponse,
  NewsTheme,
  NewsZone,
  type RssSourceResponse,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useCreateFeed, useUpdateFeed } from "../hooks/useNewsFeeds";
import { LANGUAGE_LABELS } from "../utils/news-feeds";

const MAX_PUBLISHER_LENGTH = 80;

const feedSchema = z.object({
  code: z
    .string()
    .regex(/^[A-Z][A-Z0-9_]{1,39}$/, "Majuscules, chiffres et _, en commençant par une lettre."),
  source: z.string().min(1, "Choisissez la source citée."),
  publisher: z
    .string()
    .trim()
    .min(1, "Indiquez l'éditeur.")
    .max(MAX_PUBLISHER_LENGTH, `${String(MAX_PUBLISHER_LENGTH)} caractères au plus.`),
  url: z.string().trim().startsWith("https://", "L'adresse doit commencer par https://."),
  language: z.enum(["en", "fr", "de"]),
  zones: z.array(z.enum(["US", "EA", "GB", "JP", "CH", "CA", "TN"])),
  theme: z.enum([
    "MARKETS",
    "ECONOMY",
    "COMPANIES",
    "COMMODITIES",
    "CURRENCIES",
    "CENTRAL_BANKS",
    "AFRICA",
    "TUNISIA",
  ]),
  symbols: z.array(z.string()),
});
type FeedValues = z.infer<typeof feedSchema>;

interface NewsFeedModalProps {
  /** Le flux modifié ; absent pour en ajouter un. */
  feed?: NewsFeedResponse;
  sources: RssSourceResponse[];
}

/**
 * Ajout ou modification d'un flux d'actualités (ADM-02). Le serveur vérifie l'adresse (publique,
 * en HTTPS), la source et les instruments ; le flux est lu à la prochaine collecte.
 */
export function NewsFeedModal({ feed, sources }: NewsFeedModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const create = useCreateFeed();
  const update = useUpdateFeed();
  const save = feed === undefined ? create : update;
  const notify = useToastStore((state) => state.notify);
  const { instruments } = useInstrumentCatalogue();
  const form = useForm<FeedValues>({
    resolver: zodResolver(feedSchema),
    defaultValues: {
      code: feed?.code ?? "",
      source: feed?.source ?? sources[0]?.code ?? "",
      publisher: feed?.publisher ?? "",
      url: feed?.url ?? "",
      language: feed?.language ?? "en",
      zones: feed?.zones ?? [],
      symbols: feed?.symbols ?? [],
      theme: feed?.theme ?? "MARKETS",
    },
  });
  const errors = form.formState.errors;

  const onSaved = (title: string, publisher: string) => {
    notify({
      tone: "success",
      title,
      description: `${publisher} : lu à la prochaine collecte (toutes les 15 minutes).`,
    });
    setIsOpen(false);
  };

  const submit = form.handleSubmit(({ code, ...definition }) => {
    if (feed === undefined) {
      create.mutate(
        { data: { code, ...definition } },
        {
          onSuccess: () => {
            onSaved("Flux ajouté", definition.publisher);
            form.reset();
          },
        },
      );
    } else {
      update.mutate(
        { code: feed.code, data: { ...definition, version: feed.version } },
        {
          onSuccess: () => {
            onSaved("Flux modifié", definition.publisher);
          },
        },
      );
    }
  });

  return (
    <Modal
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        save.reset();
      }}
      title={feed === undefined ? "Ajouter un flux d'actualités" : `Modifier ${feed.code}`}
      description="Un flux RSS public, en HTTPS : seuls les titres, dates et liens sont gardés."
      trigger={
        feed === undefined ? (
          <Button icon={<Plus size={16} aria-hidden="true" />}>Ajouter un flux</Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            icon={<Pencil size={16} aria-hidden="true" />}
            aria-label={`Modifier ${feed.code}`}
          >
            Modifier
          </Button>
        )
      }
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        {feed === undefined && (
          <TextField
            label="Code"
            hint="Majuscules, chiffres et _, ex. BIS_PRESS ; il ne change plus ensuite."
            error={errors.code?.message}
            {...form.register("code")}
          />
        )}
        <TextField
          label="Éditeur"
          error={errors.publisher?.message}
          {...form.register("publisher")}
        />
        <TextField
          label="Adresse du flux RSS"
          type="url"
          hint="https:// et un site public : ni adresse IP, ni service du réseau interne."
          error={errors.url?.message}
          {...form.register("url")}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            label="Source citée sous les titres"
            options={sources.map((source) => ({ value: source.code, label: source.name }))}
            {...form.register("source")}
          />
          <SelectField
            label="Langue des titres"
            options={Object.values(FeedLanguage).map((language) => ({
              value: language,
              label: LANGUAGE_LABELS[language],
            }))}
            {...form.register("language")}
          />
          <SelectField
            label="Thème des titres"
            options={Object.values(NewsTheme).map((theme) => ({
              value: theme,
              label: NEWS_THEME_LABELS[theme],
            }))}
            {...form.register("theme")}
          />
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-text">
            Zones monétaires concernées
          </legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {Object.values(NewsZone).map((zone) => (
              <label key={zone} className="flex min-h-10 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  value={zone}
                  className="size-4 accent-[var(--accent)]"
                  {...form.register("zones")}
                />
                {NEWS_ZONE_LABELS[zone]}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-text">Instruments concernés</legend>
          <div className="grid max-h-48 grid-cols-1 gap-x-4 overflow-y-auto rounded-field border border-border p-2 sm:grid-cols-2">
            {instruments.map((instrument) => (
              <label key={instrument.symbol} className="flex min-h-10 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  value={instrument.symbol}
                  className="size-4 accent-[var(--accent)]"
                  {...form.register("symbols")}
                />
                <span className="font-numeric whitespace-nowrap">{instrument.symbol}</span>
                <span className="truncate text-text-muted">{instrument.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {save.isError && <ProblemNotice problem={toProblem(save.error)} />}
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
          <Button type="submit" disabled={save.isPending}>
            {feed === undefined ? "Ajouter" : "Enregistrer"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
