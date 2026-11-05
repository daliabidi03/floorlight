import { useSession } from "@/features/auth/hooks/useSession";
import { ButtonLink } from "@/shared/ui/ButtonLink";

/** La fin de la page : la nuit du premier écran revient, avec un seul geste à faire. */
export function ClosingSection() {
  const status = useSession();
  return (
    <section
      aria-labelledby="entrer"
      data-theme="dark"
      className="home-closing relative isolate overflow-hidden text-text"
    >
      <div className="mx-auto flex max-w-[1500px] flex-col items-start gap-8 px-4 py-28 md:px-8 md:py-40">
        <h2
          id="entrer"
          className="font-display text-[clamp(3rem,8vw,7.5rem)] leading-[0.98] font-extralight tracking-[-0.05em]"
        >
          Entrez dans la salle.
        </h2>
        {status === "authenticated" ? (
          <ButtonLink to="/dashboard">Ouvrir le simulateur</ButtonLink>
        ) : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <ButtonLink to="/register">Commencer gratuitement</ButtonLink>
            <span className="text-sm text-text-muted">0 €, sans carte bancaire</span>
          </div>
        )}
      </div>
    </section>
  );
}
