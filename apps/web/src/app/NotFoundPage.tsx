import { ButtonLink } from "@/shared/ui/ButtonLink";
import { EmptyState } from "@/shared/ui/EmptyState";
import { PurposeLine } from "@/shared/ui/PurposeLine";

/** Une adresse inconnue n'a pas d'objectif dans la liste des routes : il est dit ici (EXT-62). */
const NOT_FOUND_PURPOSE = "Dire qu'une adresse n'existe pas, et vous ramener à l'accueil.";

/** Une adresse inconnue : l'en-tête commun (EXT-87), puis l'état vide et le chemin du retour. */
export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-16">
      <header data-page-header="" className="page-header flex flex-col gap-2">
        <h1 className="text-[clamp(1.9rem,3.6vw,2.75rem)] leading-[1.12] font-normal">
          Page introuvable
        </h1>
        {/* L'image de la page est celle de l'état vide, juste dessous : pas de vignette en double */}
        <PurposeLine purpose={NOT_FOUND_PURPOSE} image={null} />
      </header>
      <EmptyState
        image="carte-du-monde-1689"
        title="Cette adresse n'existe pas"
        description="Elle est mal écrite, ou la page a changé de place."
        action={<ButtonLink to="/">Revenir à l'accueil</ButtonLink>}
      />
    </div>
  );
}
