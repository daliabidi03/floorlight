import { Download, Pencil, Trash2 } from "lucide-react";
import { type SyntheticEvent, useState } from "react";

import { formatDateTime, formatPlainNumber } from "@/shared/i18n/format";
import type { DaliConversationSummaryResponse } from "@/shared/lib/api/generated/core-api";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";

/** La longueur d'un titre, comme le serveur l'accepte (DaliConversation.MAX_TITLE_LENGTH). */
const MAX_TITLE_LENGTH = 80;

type Mode = "reading" | "renaming" | "deleting";

const ICON_BUTTON =
  "inline-flex size-9 items-center justify-center rounded-field text-text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/**
 * Une conversation de la liste (EXT-116) : son titre la rouvre ; ses actions la renomment (sur
 * place), l'exportent ou la suppriment, après une confirmation sur la même ligne.
 */
export function DaliConversationRow({
  conversation,
  isCurrent,
  isChanging,
  onResume,
  onRename,
  onDelete,
  onExport,
}: {
  conversation: DaliConversationSummaryResponse;
  isCurrent: boolean;
  isChanging: boolean;
  onResume: () => void;
  onRename: (title: string) => void;
  onDelete: () => void;
  onExport: () => void;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const [mode, setMode] = useState<Mode>("reading");
  const [title, setTitle] = useState(conversation.title);
  function saveTitle(event: SyntheticEvent) {
    event.preventDefault();
    if (title.trim() !== "") {
      onRename(title.trim());
      setMode("reading");
    }
  }
  if (mode === "renaming") {
    return (
      <li className="px-1 py-2">
        <form onSubmit={saveTitle} className="flex gap-2">
          <label htmlFor={`dali-title-${conversation.id}`} className="sr-only">
            Nouveau titre
          </label>
          <input
            id={`dali-title-${conversation.id}`}
            value={title}
            maxLength={MAX_TITLE_LENGTH}
            autoFocus
            onChange={(event) => {
              setTitle(event.target.value);
            }}
            className="min-h-9 min-w-0 flex-1 rounded-field border border-field-border bg-surface-1 px-2 text-sm text-text"
          />
          <Button type="submit" size="sm" disabled={isChanging || title.trim() === ""}>
            Enregistrer
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setTitle(conversation.title);
              setMode("reading");
            }}
          >
            Annuler
          </Button>
        </form>
      </li>
    );
  }
  if (mode === "deleting") {
    return (
      <li className="flex flex-wrap items-center justify-between gap-2 px-1 py-2 text-sm">
        <span className="text-text">Supprimer « {conversation.title} » ?</span>
        <span className="flex gap-2">
          <Button size="sm" variant="danger" disabled={isChanging} onClick={onDelete}>
            Supprimer
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setMode("reading");
            }}
          >
            Garder
          </Button>
        </span>
      </li>
    );
  }
  return (
    <li className="flex items-center gap-1">
      <button
        type="button"
        onClick={onResume}
        aria-current={isCurrent ? "true" : undefined}
        className="flex min-h-11 min-w-0 flex-1 flex-col items-start rounded-field px-2 py-1.5 text-left hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-[current]:bg-surface-2"
      >
        <span className="w-full truncate text-sm text-text">{conversation.title}</span>
        <span className="text-xs text-text-muted">
          {formatDateTime(conversation.updatedAt, timezone)} ·{" "}
          {formatPlainNumber(conversation.exchangeCount)}{" "}
          {conversation.exchangeCount > 1 ? "échanges" : "échange"}
        </span>
      </button>
      <button
        type="button"
        className={ICON_BUTTON}
        onClick={() => {
          setMode("renaming");
        }}
      >
        <Pencil size={16} aria-hidden="true" />
        <span className="sr-only">Renommer « {conversation.title} »</span>
      </button>
      <button type="button" className={ICON_BUTTON} onClick={onExport}>
        <Download size={16} aria-hidden="true" />
        <span className="sr-only">Exporter « {conversation.title} »</span>
      </button>
      <button
        type="button"
        className={ICON_BUTTON}
        onClick={() => {
          setMode("deleting");
        }}
      >
        <Trash2 size={16} aria-hidden="true" />
        <span className="sr-only">Supprimer « {conversation.title} »</span>
      </button>
    </li>
  );
}
