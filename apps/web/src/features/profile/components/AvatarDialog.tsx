import { ImageUp } from "lucide-react";
import { useId, useState } from "react";

import { AccountAvatar } from "@/features/auth/components/AccountAvatar";
import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { galleryImageOf } from "@/features/auth/hooks/useMyAvatar";
import type { AvatarResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { useBlobDataUrl } from "@/shared/lib/useBlobDataUrl";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useAvatarChoice } from "../hooks/useAvatarChoice";
import { AVATAR_MEDIA_TYPES, avatarFileProblem } from "../utils/avatar-file";
import { galleryLabelOf } from "../utils/avatar-gallery";

interface AvatarDialogProps {
  name: string;
  avatar: AvatarResponse | null;
  pictureUrl: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const PREVIEW_SIZE = 128;

/**
 * Changer sa photo (EXT-102) : une image JPEG ou PNG, montrée recadrée au carré avant l'envoi
 * (le serveur fait le même recadrage, la réduit à 256 px et retire ses métadonnées), ou un avatar
 * de la galerie, enregistré au clic. « Revenir aux initiales » retire l'une ou l'autre.
 */
export function AvatarDialog({ name, avatar, pictureUrl, open, onOpenChange }: AvatarDialogProps) {
  const choice = useAvatarChoice();
  const [file, setFile] = useState<File | null>(null);
  const [fileProblem, setFileProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const filePreview = useBlobDataUrl(file);
  const inputId = useId();

  function startOver() {
    setFile(null);
    setFileProblem(null);
    setSaved(null);
    choice.reset();
  }

  async function run(action: () => Promise<unknown>, message: string) {
    setSaved(null);
    try {
      await action();
      setFile(null);
      setSaved(message);
    } catch {
      // Le refus du serveur est affiché par ProblemNotice : la fenêtre reste ouverte
      setSaved(null);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          startOver();
        }
        onOpenChange(isOpen);
      }}
      title="Votre photo"
      description="Une photo, un avatar de la galerie ou vos initiales."
      isWide
    >
      <div className="flex flex-col gap-6">
        <section aria-labelledby={`${inputId}-photo`} className="flex flex-col gap-4 sm:flex-row">
          <AccountAvatar name={name} pictureUrl={filePreview ?? pictureUrl} size={PREVIEW_SIZE} />
          <div className="flex min-w-0 flex-col gap-3">
            <h3 id={`${inputId}-photo`} className="font-display text-base">
              Une photo
            </h3>
            <p className="text-sm text-text-muted">
              JPEG ou PNG, 2 Mo au plus. Recadrée au carré, sans le lieu ni l'appareil.
            </p>
            <div className="flex flex-wrap gap-2">
              <label
                htmlFor={inputId}
                className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-field border border-border px-3 text-sm hover:bg-surface-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
              >
                <ImageUp size={16} aria-hidden="true" />
                Choisir une photo
                <input
                  id={inputId}
                  type="file"
                  accept={AVATAR_MEDIA_TYPES.join(",")}
                  className="sr-only"
                  onChange={(event) => {
                    const chosen = event.target.files?.[0] ?? null;
                    event.target.value = "";
                    setSaved(null);
                    choice.reset();
                    if (chosen === null) {
                      return;
                    }
                    const problem = avatarFileProblem(chosen);
                    setFileProblem(problem);
                    setFile(problem === null ? chosen : null);
                  }}
                />
              </label>
              {file !== null && (
                <Button
                  disabled={choice.isBusy}
                  onClick={() => void run(() => choice.upload(file), "Photo enregistrée.")}
                >
                  Enregistrer la photo
                </Button>
              )}
            </div>
            {fileProblem !== null && (
              <p role="alert" className="text-sm text-loss-text">
                {fileProblem}
              </p>
            )}
          </div>
        </section>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 font-display text-base">Ou un avatar</legend>
          {choice.isGalleryLoading ? (
            <Skeleton className="h-28 w-full" />
          ) : (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {choice.galleryKeys.map((key) => {
                const isCurrent = avatar?.kind === "GALLERY" && avatar.galleryKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={isCurrent}
                    aria-label={galleryLabelOf(key)}
                    disabled={choice.isBusy}
                    onClick={() => void run(() => choice.choose(key), "Avatar enregistré.")}
                    className={classNames(
                      "flex aspect-square items-center justify-center rounded-field border p-2 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60",
                      isCurrent ? "border-accent bg-surface-2" : "border-border",
                    )}
                  >
                    <img
                      src={galleryImageOf(key)}
                      alt=""
                      width={64}
                      height={64}
                      loading="lazy"
                      className="size-full max-w-16 object-contain"
                    />
                  </button>
                );
              })}
            </div>
          )}
          <p className="text-xs text-text-muted">Fluent Emoji de Microsoft, licence MIT.</p>
        </fieldset>

        {choice.problem !== null && <ProblemNotice problem={choice.problem} />}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-sm text-gain-text">
            {saved ?? ""}
          </p>
          {avatar !== null && (
            <Button
              variant="secondary"
              disabled={choice.isBusy}
              onClick={() => void run(choice.remove, "Vos initiales sont revenues.")}
            >
              Revenir aux initiales
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
