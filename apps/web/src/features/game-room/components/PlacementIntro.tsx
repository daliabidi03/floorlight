import { formatDateTime } from "@/shared/i18n/format";
import type { PlacementTestResponse } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";

import { GAME_ROOM_PATH } from "../utils/game-room-paths";

/** Avant le test (EXT-249) : ce qu'il change, ce qu'il ne change pas, et le droit de le passer. */
export function PlacementIntro({
  test,
  onStart,
}: {
  test: PlacementTestResponse;
  onStart: () => void;
}) {
  const { placement, nextAttemptAt, questions } = test;
  return (
    <section
      aria-label="Avant de commencer"
      className="flex max-w-3xl flex-col gap-5 rounded-card border border-border bg-surface-1 p-5 sm:p-6"
    >
      {placement !== null && (
        <p className="text-text">
          Votre départ actuel : <strong>niveau {placement.startLevelPosition}</strong>,{" "}
          {placement.startLevelTitle}.
        </p>
      )}
      <ul className="flex list-disc flex-col gap-2 pl-5 text-text marker:text-text-muted">
        <li>Les questions vont des bases aux grandes crises.</li>
        <li>Si vous hésitez, choisissez « Je ne sais pas » : deviner fausserait votre départ.</li>
        <li>Tous les niveaux avant votre départ restent ouverts.</li>
        <li>Votre progression et vos scores ne changent pas.</li>
      </ul>
      {nextAttemptAt !== null && (
        <p className="text-sm text-text-muted">
          Vous pourrez repasser le test, avec un nouveau tirage, à partir du{" "}
          {formatDateTime(nextAttemptAt)}.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {nextAttemptAt === null && (
          <Button onClick={onStart}>Commencer les {questions.length} questions</Button>
        )}
        <ButtonLink to={GAME_ROOM_PATH} variant={nextAttemptAt === null ? "secondary" : "primary"}>
          {placement === null ? "Passer cette étape" : "Voir les niveaux"}
        </ButtonLink>
      </div>
    </section>
  );
}
