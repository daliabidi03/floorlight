import { zodResolver } from "@hookform/resolvers/zod";
import { Megaphone } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { useAnnouncements } from "@/features/notifications/hooks/useAnnouncements";
import { formatDateTime, formatNumber } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { PageHeader } from "@/shared/ui/PageHeader";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { StatusPill } from "@/shared/ui/StatusPill";
import { TextAreaField } from "@/shared/ui/TextAreaField";
import { TextField } from "@/shared/ui/TextField";

import { type Audience, AUDIENCE_LABELS, audienceLabelOf } from "../utils/announcement-audience";

const MAX_TITLE_LENGTH = 120;
const MAX_BODY_LENGTH = 2_000;

const announcementSchema = z.object({
  audience: z.enum(["ALL", "TRADER", "ANALYST", "INSTRUCTOR", "ADMIN"]),
  title: z
    .string()
    .trim()
    .min(1, { error: "Le titre est obligatoire." })
    .max(MAX_TITLE_LENGTH, { error: `${String(MAX_TITLE_LENGTH)} caractères au plus.` }),
  body: z
    .string()
    .trim()
    .min(1, { error: "Le texte est obligatoire." })
    .max(MAX_BODY_LENGTH, { error: `${String(MAX_BODY_LENGTH)} caractères au plus.` }),
});
type AnnouncementValues = z.infer<typeof announcementSchema>;

/**
 * Les annonces de l'administration (EXT-55) : à tous les comptes actifs ou à ceux d'un rôle ; chacun
 * la reçoit selon sa préférence « Annonce ». Chaque envoi est audité.
 */
export function AnnouncementsPage() {
  const { history, isLoading, isError, retry, send, isSending, problem } = useAnnouncements();
  const [sentTo, setSentTo] = useState<number | null>(null);
  const form = useForm<AnnouncementValues>({
    resolver: zodResolver(announcementSchema),
    defaultValues: { audience: "ALL", title: "", body: "" },
  });
  const onSubmit = form.handleSubmit(async (values) => {
    setSentTo(null);
    const sent = await send(values);
    if (sent !== null) {
      setSentTo(sent.recipients);
      form.reset({ audience: values.audience, title: "", body: "" });
    }
  });
  return (
    // Toute la largeur, comme les autres pages : la nouvelle annonce à gauche, les envoyées à
    // droite (jury, EXT-242 partie C)
    <div className="grid gap-6 xl:grid-cols-2 xl:items-start [&>header]:xl:col-span-2">
      <PageHeader
        title="Annonces de la plateforme"
        description="Elle arrive dans la cloche, et par e-mail pour qui l'a choisi."
      />
      <Card title="Nouvelle annonce">
        <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
          <SelectField
            label="Destinataires"
            options={(Object.keys(AUDIENCE_LABELS) as Audience[]).map((value) => ({
              value,
              label: AUDIENCE_LABELS[value],
            }))}
            {...form.register("audience")}
          />
          <TextField
            label="Titre"
            maxLength={MAX_TITLE_LENGTH}
            error={form.formState.errors.title?.message}
            {...form.register("title")}
          />
          <TextAreaField
            label="Texte"
            rows={4}
            maxLength={MAX_BODY_LENGTH}
            hint="Texte simple, sans mise en forme."
            error={form.formState.errors.body?.message}
            {...form.register("body")}
          />
          {problem !== null && <ProblemNotice problem={problem} />}
          {sentTo !== null && (
            <Notice tone="success" title="Annonce envoyée">
              {sentTo === 0
                ? "Aucun compte actif n'a ce rôle."
                : `Elle arrive chez ${formatNumber(sentTo, 0)} ${sentTo === 1 ? "compte" : "comptes"}.`}
            </Notice>
          )}
          <Button
            type="submit"
            className="self-start"
            disabled={isSending}
            icon={<Megaphone size={16} aria-hidden="true" />}
          >
            {isSending ? "Envoi…" : "Envoyer l'annonce"}
          </Button>
        </form>
      </Card>
      <Card title="Annonces envoyées" description="Les 50 dernières.">
        {isLoading && <Skeleton className="h-32 w-full" />}
        {isError && <ErrorState message="L'historique n'a pas pu être chargé." onRetry={retry} />}
        {history !== null && history.length === 0 && (
          <EmptyState
            title="Aucune annonce"
            description="La première annonce envoyée apparaîtra ici."
          />
        )}
        {history !== null && history.length > 0 && (
          <ul aria-label="Annonces envoyées" className="flex flex-col divide-y divide-border">
            {history.map((announcement) => (
              <li key={announcement.id} className="flex flex-col gap-1.5 py-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <StatusPill tone="positive">Envoyée</StatusPill>
                  <span className="text-xs text-text-muted">
                    {audienceLabelOf(announcement.audience)} ·{" "}
                    {formatNumber(announcement.recipients, 0)}{" "}
                    {announcement.recipients === 1 ? "destinataire" : "destinataires"}
                  </span>
                  <time
                    dateTime={announcement.sentAt}
                    className="ml-auto font-numeric text-xs text-text-muted"
                  >
                    {formatDateTime(announcement.sentAt)}
                  </time>
                </div>
                <p className="font-medium">{announcement.title}</p>
                <p className="text-sm whitespace-pre-line text-text-muted">{announcement.body}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
