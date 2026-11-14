import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { NotificationPreferencesCard } from "@/features/notifications/components/NotificationPreferencesCard";
import { useScrollToHash } from "@/shared/lib/use-scroll-to-hash";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { AccountCard } from "./AccountCard";
import { ChangePasswordCard } from "./ChangePasswordCard";
import { EmailChangeCard } from "./EmailChangeCard";
import { LinkedAccountsCard } from "./LinkedAccountsCard";
import { PersonalDataCard } from "./PersonalDataCard";
import { PreferencesCard } from "./PreferencesCard";
import { ProfileGlance } from "./ProfileGlance";
import { ProfileIdentity } from "./ProfileIdentity";
import { ProfileSection } from "./ProfileSection";
import { SessionsCard } from "./SessionsCard";
import { TwoFactorCard } from "./TwoFactorCard";

/** Les sections de la page, dans l'ordre : leurs ancres servent aux liens (« /profile#securite »). */
const SECTIONS = [
  { id: "identite", title: "Identité" },
  { id: "securite", title: "Sécurité" },
  { id: "preferences", title: "Préférences" },
  { id: "donnees", title: "Données" },
] as const;

/**
 * Mon profil (EXT-08, EXT-102, NFR-04, SEC-01, SEC-05) : la photo et l'identité, les résultats en
 * un coup d'œil, puis quatre sections (identité, sécurité, préférences, données), chacune avec son
 * ancre.
 */
export function ProfilePage() {
  const { account, isLoading } = useCurrentUser();
  useScrollToHash(account !== null);
  return (
    <div className="flex max-w-4xl flex-col gap-10">
      <div className="flex flex-col gap-6">
        <PageHeader title="Mon profil" />
        {isLoading && (
          <div aria-busy="true" className="flex flex-col gap-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        )}
        {!isLoading && account === null && (
          <ErrorState message="Votre profil n'a pas pu être chargé. Rechargez la page ou reconnectez-vous." />
        )}
        {account !== null && (
          <>
            <ProfileIdentity account={account} />
            <nav aria-label="Sections du profil">
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {SECTIONS.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="inline-flex min-h-10 items-center text-text-muted underline-offset-4 hover:text-text hover:underline"
                    >
                      {section.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <ProfileGlance />
          </>
        )}
      </div>
      {account !== null && (
        <>
          <ProfileSection id="identite" title="Identité">
            <AccountCard account={account} />
            <EmailChangeCard currentEmail={account.email} />
          </ProfileSection>
          <ProfileSection id="securite" title="Sécurité">
            <ChangePasswordCard />
            <TwoFactorCard account={account} />
            <SessionsCard />
            <LinkedAccountsCard />
          </ProfileSection>
          <ProfileSection id="preferences" title="Préférences">
            <PreferencesCard />
            <NotificationPreferencesCard />
          </ProfileSection>
          <ProfileSection id="donnees" title="Données">
            <PersonalDataCard account={account} />
          </ProfileSection>
        </>
      )}
    </div>
  );
}
