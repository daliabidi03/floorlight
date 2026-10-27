import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { totpCodeSchema } from "@/features/auth/utils/schemas";
import {
  type AccountResponse,
  getGetMyProfileQueryKey,
  useDisableTotp,
  useEnableTotp,
  useStartTotpSetup,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { PasswordField } from "@/shared/ui/PasswordField";
import { TextField } from "@/shared/ui/TextField";

import { TotpQrCode } from "./TotpQrCode";

const enableSchema = z.object({ code: totpCodeSchema });
const disableSchema = z.object({
  password: z.string().min(1, { error: "Le mot de passe est obligatoire." }),
  code: totpCodeSchema,
});

/**
 * Double authentification optionnelle (SEC-01) : activation en deux temps (scanner, puis saisir un
 * premier code) et désactivation protégée par le mot de passe et un code.
 */
export function TwoFactorCard({ account }: { account: AccountResponse }) {
  const queryClient = useQueryClient();
  const refreshProfile = () =>
    queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() });
  const setup = useStartTotpSetup();
  const enable = useEnableTotp({ mutation: { onSuccess: refreshProfile } });
  const disable = useDisableTotp({ mutation: { onSuccess: refreshProfile } });
  const enableForm = useForm<z.infer<typeof enableSchema>>({
    resolver: zodResolver(enableSchema),
    defaultValues: { code: "" },
  });
  const disableForm = useForm<z.infer<typeof disableSchema>>({
    resolver: zodResolver(disableSchema),
    defaultValues: { password: "", code: "" },
  });
  const pendingSetup =
    setup.data?.status === 200 && !account.isTotpEnabled ? setup.data.data : null;

  return (
    <Card
      title="Double authentification"
      description="Un code à 6 chiffres, généré par votre téléphone, est demandé à chaque connexion."
    >
      {account.isTotpEnabled ? (
        <form
          noValidate
          onSubmit={(event) =>
            void disableForm.handleSubmit((values) => {
              disable.mutate({ data: values });
            })(event)
          }
          className="flex flex-col gap-4"
        >
          <p className="flex items-center gap-2 text-sm text-gain-text">
            <ShieldCheck size={18} aria-hidden="true" />
            Active sur votre compte.
          </p>
          <PasswordField
            label="Mot de passe"
            autoComplete="current-password"
            error={disableForm.formState.errors.password?.message}
            {...disableForm.register("password")}
          />
          <TextField
            label="Code actuel de l'application"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            error={disableForm.formState.errors.code?.message}
            {...disableForm.register("code")}
          />
          {disable.isError && <ProblemNotice problem={toProblem(disable.error)} />}
          <Button
            type="submit"
            variant="danger"
            disabled={disable.isPending}
            className="self-start"
          >
            Désactiver la double authentification
          </Button>
        </form>
      ) : pendingSetup === null ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-text-muted">
            Inactive. Installez une application d'authentification (Google Authenticator, Microsoft
            Authenticator, FreeOTP…) puis activez la protection.
          </p>
          {setup.isError && <ProblemNotice problem={toProblem(setup.error)} />}
          <Button
            variant="secondary"
            disabled={setup.isPending}
            onClick={() => {
              setup.mutate();
            }}
            className="self-start"
          >
            Activer la double authentification
          </Button>
        </div>
      ) : (
        <form
          noValidate
          onSubmit={(event) =>
            void enableForm.handleSubmit((values) => {
              enable.mutate({ data: values });
            })(event)
          }
          className="flex flex-col gap-4"
        >
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>Scannez ce QR code avec votre application d'authentification.</li>
            <li>Saisissez le code à 6 chiffres qu'elle affiche pour Floorlight.</li>
          </ol>
          <TotpQrCode provisioningUri={pendingSetup.provisioningUri} />
          <p className="text-xs text-text-muted">
            Impossible de scanner ? Saisissez cette clé à la main :{" "}
            <span className="font-numeric break-all text-text">{pendingSetup.secret}</span>
          </p>
          <TextField
            label="Code affiché par l'application"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            error={enableForm.formState.errors.code?.message}
            {...enableForm.register("code")}
          />
          {enable.isError && <ProblemNotice problem={toProblem(enable.error)} />}
          <Button type="submit" disabled={enable.isPending} className="self-start">
            Confirmer et activer
          </Button>
        </form>
      )}
    </Card>
  );
}
