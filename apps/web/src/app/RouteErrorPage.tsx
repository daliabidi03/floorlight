import { useNavigate } from "react-router";

import { ErrorState } from "@/shared/ui/ErrorState";

/** Affiché si un écran plante pendant son rendu : message humain au lieu d'une page blanche. */
export function RouteErrorPage() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="sr-only">Erreur</h1>
      <ErrorState
        title="Cet écran a rencontré un problème"
        message="Une erreur inattendue s'est produite pendant l'affichage. Rechargez l'écran ; si le problème persiste, signalez-le."
        onRetry={() => {
          void navigate(0);
        }}
      />
    </div>
  );
}
