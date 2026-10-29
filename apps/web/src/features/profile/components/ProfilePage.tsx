import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { AccountCard } from "./AccountCard";
import { ChangePasswordCard } from "./ChangePasswordCard";
import { PersonalDataCard } from "./PersonalDataCard";
import { PreferencesCard } from "./PreferencesCard";
import { TwoFactorCard } from "./TwoFactorCard";

/** Mon profil (EXT-08, NFR-04, SEC-01, SEC-05) : compte, préférences, sécurité et données personnelles. */
export function ProfilePage() {
  const { account, isLoading } = useCurrentUser();
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader
        title="Mon profil"
        description={
          <>
            Devise de référence, fuseau horaire, double authentification, export et suppression de
            vos données.
          </>
        }
      />
      {isLoading && (
        <div aria-busy="true" className="flex flex-col gap-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      )}
      {!isLoading && account === null && (
        <ErrorState message="Votre profil n'a pas pu être chargé. Rechargez la page ou reconnectez-vous." />
      )}
      {account !== null && (
        <>
          <AccountCard account={account} />
          <PreferencesCard />
          <ChangePasswordCard />
          <TwoFactorCard account={account} />
          <PersonalDataCard account={account} />
        </>
      )}
    </div>
  );
}
