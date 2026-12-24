import { Link } from "react-router";

import { useSession } from "@/features/auth/hooks/useSession";

/** L'action de l'accueil : s'inscrire pour un visiteur, ouvrir le simulateur une fois connecté. */
export function StartLink() {
  const isSignedIn = useSession() === "authenticated";
  return isSignedIn ? (
    <Link to="/dashboard" className="d-button d-button--bright">
      Ouvrir le simulateur
    </Link>
  ) : (
    <Link to="/register" className="d-button d-button--bright">
      Commencer gratuitement
    </Link>
  );
}
