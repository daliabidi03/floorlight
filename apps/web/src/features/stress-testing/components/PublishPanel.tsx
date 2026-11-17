import { Share2, Undo2 } from "lucide-react";
import { useState } from "react";

import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Notice } from "@/shared/ui/Notice";
import { TextField } from "@/shared/ui/TextField";

import { usePublication } from "../hooks/usePublications";

const TITLE_MIN = 3;
const TITLE_MAX = 120;

/**
 * Publier ce stress test pour tous, en lecture seule (EXT-138) : un titre, puis « Publier ». Une
 * fois publié, « Retirer » le rend à son auteur seul. L'apprenant le lit sans réglages ni lancement.
 */
export function PublishPanel({
  run,
  isPublished,
}: {
  run: StressRunResponse;
  isPublished: boolean;
}) {
  const [title, setTitle] = useState(run.scenarioName);
  const publication = usePublication();
  const isTitleValid = title.trim().length >= TITLE_MIN && title.trim().length <= TITLE_MAX;
  return (
    <div className="flex flex-col gap-2">
      {isPublished ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-text">Publié pour tous, en lecture seule.</p>
          <Button
            variant="secondary"
            size="sm"
            icon={<Undo2 size={16} aria-hidden="true" />}
            disabled={publication.isBusy}
            onClick={() => {
              publication.withdraw(run.id);
            }}
          >
            Retirer la publication
          </Button>
        </div>
      ) : (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (isTitleValid) {
              publication.publish(run.id, title.trim(), "");
            }
          }}
        >
          <TextField
            label="Titre de la publication"
            value={title}
            maxLength={TITLE_MAX}
            onChange={(event) => {
              setTitle(event.target.value);
            }}
            className="min-w-64 flex-1"
          />
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            icon={<Share2 size={16} aria-hidden="true" />}
            disabled={!isTitleValid || publication.isBusy}
          >
            Publier
          </Button>
        </form>
      )}
      {publication.problem !== null && (
        <Notice tone="error" title="Publication refusée">
          {publication.problem.detail}
        </Notice>
      )}
    </div>
  );
}
