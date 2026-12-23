import { Plus, UserPlus } from "lucide-react";
import { type SyntheticEvent, useState } from "react";

import { Button } from "@/shared/ui/Button";
import { TextField } from "@/shared/ui/TextField";

import { usePrivateCompetitions } from "../hooks/usePrivateCompetitions";
import { PrivateCompetitionModal } from "./PrivateCompetitionModal";

/**
 * « Concours entre amis » (EXT-244) : entrer avec un code reçu, ou ouvrir le sien. Un concours privé
 * n'est vu que de ses participants ; son code est sur sa carte, à partager.
 */
export function PrivateCompetitionPanel() {
  const [code, setCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const actions = usePrivateCompetitions(() => {
    setCode("");
    setIsCreating(false);
  });
  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    actions.join(code);
  };
  return (
    <section
      aria-labelledby="concours-prives"
      className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 px-4 py-3 md:flex-row md:items-end md:justify-between"
    >
      <div className="flex flex-col gap-1">
        <h2 id="concours-prives" className="text-base font-semibold text-text">
          Concours entre amis
        </h2>
        <p className="text-sm text-text-muted">Privé : seuls ceux qui ont le code y entrent.</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <form className="flex items-end gap-2" onSubmit={onSubmit}>
          <TextField
            label="Code reçu"
            value={code}
            maxLength={20}
            autoComplete="off"
            error={actions.joinProblem ?? undefined}
            onChange={(event) => {
              setCode(event.target.value);
            }}
          />
          <Button
            type="submit"
            variant="secondary"
            icon={<UserPlus size={16} aria-hidden="true" />}
            disabled={code.trim() === "" || actions.isJoining}
          >
            {actions.isJoining ? "Inscription…" : "Rejoindre"}
          </Button>
        </form>
        <Button
          variant="secondary"
          icon={<Plus size={16} aria-hidden="true" />}
          onClick={() => {
            actions.resetOpen();
            setIsCreating(true);
          }}
        >
          Créer un concours privé
        </Button>
      </div>
      {isCreating && (
        <PrivateCompetitionModal
          onClose={() => {
            setIsCreating(false);
          }}
          onCreate={actions.open}
          isCreating={actions.isOpening}
          problem={actions.openProblem}
        />
      )}
    </section>
  );
}
