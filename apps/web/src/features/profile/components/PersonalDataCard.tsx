import { useQueryClient } from "@tanstack/react-query";
import { Download, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import {
  type AccountResponse,
  exportMyData,
  useDeleteMyAccount,
} from "@/shared/lib/api/generated/core-api";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";
import { successOf } from "@/shared/lib/api/success";
import { downloadJson } from "@/shared/lib/download";
import { useSessionStore } from "@/shared/lib/session-store";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Modal } from "@/shared/ui/Modal";
import { PasswordField } from "@/shared/ui/PasswordField";
import { TextField } from "@/shared/ui/TextField";

const EXPORT_FILE_NAME = "floorlight-mes-donnees.json";

/** Mes données (SEC-05) : tout télécharger, ou supprimer le compte et ses données personnelles. */
export function PersonalDataCard({ account }: { account: AccountResponse }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const signOut = useSessionStore((state) => state.signOut);
  const [exportProblem, setExportProblem] = useState<ProblemDetails | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const remove = useDeleteMyAccount({
    mutation: {
      onSuccess: () => {
        // Retour à l'accueil. La session fermée par l'utilisateur (« signed-out ») ne déclenche pas
        // la garde de l'écran quitté : elle ne renverra pas vers la connexion.
        void Promise.resolve(navigate("/", { replace: true })).then(() => {
          signOut();
          queryClient.clear();
        });
      },
    },
  });

  async function exportData() {
    setExportProblem(null);
    setIsExporting(true);
    try {
      downloadJson(EXPORT_FILE_NAME, successOf(await exportMyData()).data);
    } catch (error) {
      setExportProblem(toProblem(error));
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <Card
      title="Mes données"
      description="Vous gardez la main sur vos données personnelles : consultation et effacement."
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <p className="text-sm text-text-muted">
            Téléchargez toutes les données que Floorlight détient sur vous, au format JSON.
          </p>
          <Button
            variant="secondary"
            icon={<Download size={16} aria-hidden="true" />}
            disabled={isExporting}
            onClick={() => void exportData()}
            className="self-start"
          >
            Télécharger mes données
          </Button>
          {exportProblem !== null && <ProblemNotice problem={exportProblem} />}
        </div>
        <Modal
          title="Supprimer mon compte"
          description="Votre e-mail, votre pseudonyme, votre mot de passe et votre double authentification seront effacés. Le journal d'audit ne garde qu'un identifiant anonyme. Cette action est définitive."
          trigger={
            <Button
              variant="danger"
              icon={<Trash2 size={16} aria-hidden="true" />}
              className="self-start"
            >
              Supprimer mon compte
            </Button>
          }
          footer={
            <Button
              variant="danger"
              disabled={remove.isPending || password === ""}
              onClick={() => {
                remove.mutate({
                  data: { password, ...(account.isTotpEnabled ? { totpCode } : {}) },
                });
              }}
            >
              Supprimer définitivement
            </Button>
          }
        >
          <div className="flex flex-col gap-4">
            <PasswordField
              label="Mot de passe, pour confirmer"
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
            />
            {account.isTotpEnabled && (
              <TextField
                label="Code de double authentification"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={totpCode}
                onChange={(event) => {
                  setTotpCode(event.target.value);
                }}
              />
            )}
            {remove.isError && <ProblemNotice problem={toProblem(remove.error)} />}
          </div>
        </Modal>
      </div>
    </Card>
  );
}
