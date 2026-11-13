import { Link2, Unlink } from "lucide-react";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import type { ExternalIdentityResponse } from "@/shared/lib/api/generated/core-api";
import { formatDate } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useLinkedAccounts } from "../hooks/useLinkedAccounts";

function LinkState({ link }: { link: ExternalIdentityResponse }) {
  if (link.status === "PENDING") {
    return (
      <p className="text-sm text-warning-text">
        En attente : ouvrez le lien reçu à l'adresse de votre compte.
      </p>
    );
  }
  return (
    <p className="text-sm text-text-muted">
      Relié le {formatDate(link.confirmedAt ?? link.createdAt)} · {link.emailHint}
    </p>
  );
}

/**
 * Comptes reliés (EXT-50, EXT-102) : se connecter aussi avec Google, Microsoft, Facebook ou X (et
 * Apple s'il est activé). Une liaison est toujours confirmée par un lien reçu à l'adresse du compte
 * (ADR-051 D2).
 */
export function LinkedAccountsCard() {
  const {
    isLoading,
    isError,
    rows,
    orphanLinks,
    problem,
    busyProvider,
    link,
    unlink,
    isUnlinking,
  } = useLinkedAccounts();

  if (!isLoading && !isError && rows.length === 0 && orphanLinks.length === 0) {
    return null;
  }
  return (
    <Card
      title="Comptes reliés"
      description="Connectez-vous aussi avec un fournisseur. Une liaison est confirmée par un lien envoyé à l'adresse de votre compte."
    >
      {isLoading && <Skeleton className="h-16 w-full" />}
      {isError && <ErrorState message="Vos comptes reliés n'ont pas pu être chargés." />}
      {!isLoading && !isError && (
        <ul className="flex flex-col divide-y divide-border">
          {rows.map(({ provider, link: current }) => (
            <li
              key={provider.code}
              className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div>
                <p className="font-medium">{provider.label}</p>
                {current === null ? (
                  <p className="text-sm text-text-muted">Pas encore relié.</p>
                ) : (
                  <LinkState link={current} />
                )}
              </div>
              {current === null || current.status === "PENDING" ? (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Link2 size={16} aria-hidden="true" />}
                  disabled={busyProvider !== null}
                  onClick={() => {
                    void link(provider.code);
                  }}
                >
                  {current === null ? `Relier ${provider.label}` : "Renvoyer le lien"}
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Unlink size={16} aria-hidden="true" />}
                  disabled={isUnlinking}
                  onClick={() => {
                    unlink(current.id);
                  }}
                >
                  {`Délier ${provider.label}`}
                </Button>
              )}
            </li>
          ))}
          {orphanLinks.map((orphan) => (
            <li
              key={orphan.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div>
                <p className="font-medium">{orphan.providerLabel}</p>
                <p className="text-sm text-text-muted">
                  Fournisseur désactivé sur cette plateforme.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                icon={<Unlink size={16} aria-hidden="true" />}
                disabled={isUnlinking}
                onClick={() => {
                  unlink(orphan.id);
                }}
              >
                {`Délier ${orphan.providerLabel}`}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {problem !== null && (
        <div className="mt-4">
          <ProblemNotice problem={problem} />
        </div>
      )}
    </Card>
  );
}
