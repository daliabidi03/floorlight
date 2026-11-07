import { useSession } from "@/features/auth/hooks/useSession";
import { ButtonLink } from "@/shared/ui/ButtonLink";

/** Le geste de la page, avec les mêmes mots que l'accueil et l'en-tête (EXT-21). */
export function DiscoverActions() {
  const status = useSession();
  if (status === "authenticated") {
    return <ButtonLink to="/dashboard">Ouvrir le simulateur</ButtonLink>;
  }
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <ButtonLink to="/register">Commencer gratuitement</ButtonLink>
      <span className="text-sm text-text-muted">0 €, sans carte bancaire</span>
    </div>
  );
}
