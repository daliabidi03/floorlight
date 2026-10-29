import { ArrowRight, LogIn, UserPlus } from "lucide-react";

import { useSession } from "@/features/auth/hooks/useSession";
import { ButtonLink } from "@/shared/ui/ButtonLink";

/** S'inscrire ou se connecter ; une fois connecté, ouvrir le simulateur. */
export function AccountActions() {
  const status = useSession();
  if (status === "authenticated") {
    return (
      <div className="flex flex-wrap gap-3">
        <ButtonLink to="/dashboard" icon={<ArrowRight size={18} aria-hidden="true" />}>
          Ouvrir le simulateur
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-3">
      <ButtonLink to="/register" icon={<UserPlus size={18} aria-hidden="true" />}>
        S'inscrire
      </ButtonLink>
      <ButtonLink to="/login" variant="secondary" icon={<LogIn size={18} aria-hidden="true" />}>
        Se connecter
      </ButtonLink>
    </div>
  );
}
