import { Link } from "react-router";

import type { DaliWriterResponse } from "@/shared/lib/api/generated/core-api";
import { Skeleton } from "@/shared/ui/Skeleton";

/** La méthode de Dali sur la page Sources : ce qui est envoyé, à qui, et pourquoi. */
const DALI_METHOD_PATH = "/sources#methode-dali";

/**
 * Chez qui part une question, dit avant la première (AUD-25, ADR-107 D11) : le fournisseur du
 * modèle de rédaction est nommé par core-api, jamais écrit ici. Pendant le chargement, une ligne
 * d'attente (la phrase ne change pas sous les yeux) ; si on ne peut pas le savoir, la phrase
 * prudente vaut pour tous les cas.
 *
 * @param writer le fournisseur ; `null` si le moteur du site répond seul ; `undefined` s'il n'est
 *     pas encore connu
 * @param isUnavailable la réponse n'a pas pu être lue : on ne saura pas qui rédige
 */
export function DaliWriterNotice({
  writer,
  isUnavailable,
}: {
  writer: DaliWriterResponse | null | undefined;
  isUnavailable: boolean;
}) {
  if (writer === undefined && !isUnavailable) {
    return <Skeleton className="h-8 w-full" />;
  }
  return (
    <p className="text-xs text-text-muted">
      {sentenceFor(writer)}{" "}
      <Link
        to={DALI_METHOD_PATH}
        className="text-accent-text underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Ce qui est envoyé
      </Link>
    </p>
  );
}

function sentenceFor(writer: DaliWriterResponse | null | undefined): string {
  if (writer === null) {
    return "Dali répond avec le moteur du site, sans modèle de langue : votre question ne quitte pas la plateforme.";
  }
  if (writer === undefined) {
    return "Votre question peut partir chez un fournisseur de modèle de langue externe. N'y mettez aucune donnée personnelle.";
  }
  if (!writer.isExternal) {
    return `La réponse est rédigée par un modèle installé sur le serveur de Floorlight (${writer.provider}) : votre question ne sort pas de la plateforme.`;
  }
  return `Votre question part chez ${writer.provider}, fournisseur de modèle de langue externe. N'y mettez aucune donnée personnelle.`;
}
