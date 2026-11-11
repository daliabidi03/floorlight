import { ButtonLink } from "@/shared/ui/ButtonLink";
import { EmptyState } from "@/shared/ui/EmptyState";
import { PurposeLine } from "@/shared/ui/PurposeLine";

/** Une adresse inconnue n'a pas d'objectif dans la liste des routes : il est dit ici (EXT-62). */
const NOT_FOUND_PURPOSE = "Dire qu'une adresse n'existe pas, et vous ramener à l'accueil.";

export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-16">
      <h1 className="sr-only">Page introuvable</h1>
      {/* L'image de la page est celle de l'état vide, juste dessous : pas de vignette en double */}
      <PurposeLine purpose={NOT_FOUND_PURPOSE} image={null} />
      <EmptyState
        image="carte-du-monde-1689"
        title="Cette page n'existe pas"
        description="L'adresse est peut-être mal écrite, ou la page a été déplacée. Revenez à l'accueil pour continuer."
        action={<ButtonLink to="/">Revenir à l'accueil</ButtonLink>}
      />
    </div>
  );
}
