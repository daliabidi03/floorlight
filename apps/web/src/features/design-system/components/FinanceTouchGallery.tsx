import { RiskScoreGauge } from "@/features/portfolios/components/RiskScoreGauge";
import { Button } from "@/shared/ui/Button";
import { CandleSkeleton } from "@/shared/ui/CandleSkeleton";
import { DataBadge } from "@/shared/ui/DataBadge";

/**
 * La touche « finance » (docs/02 §4) : grille de terminal, mèches de bougies, lueur ambrée,
 * chiffres en chasse fixe. Exemples d'illustration, signalés comme tels.
 */
export function FinanceTouchGallery() {
  return (
    <div className="flex flex-col gap-6">
      <DataBadge kind="editorial" />
      <div className="grid gap-4 lg:grid-cols-3">
        <figure className="relative isolate overflow-hidden rounded-card border border-border bg-surface-1 p-5">
          <div aria-hidden="true" className="terminal-grid absolute inset-0 -z-10" />
          <figcaption className="text-sm font-medium">Grille de terminal</figcaption>
          <p className="mt-1 text-sm text-text-muted">
            Quadrillage de 24 px, à peine visible, qui s'efface vers le bas : en haut de chaque
            écran et derrière l'en-tête du tableau de bord.
          </p>
        </figure>
        <figure className="rounded-card border border-border bg-surface-1 p-5">
          <figcaption className="text-sm font-medium">Mèches de bougies</figcaption>
          <p className="mt-1 text-sm text-text-muted">
            Squelette d'un graphique de prix pendant son chargement : des silhouettes grises, sans
            chiffre ni axe.
          </p>
          <div aria-busy="true" className="mt-3">
            <CandleSkeleton className="h-28 w-full" />
          </div>
        </figure>
        <figure className="rounded-card border border-border bg-surface-1 p-5">
          <figcaption className="text-sm font-medium">Lueur ambrée</figcaption>
          <p className="mt-1 text-sm text-text-muted">
            Le bouton principal s'éclaire au survol ; une place ouverte rayonne sur la planète des
            marchés.
          </p>
          <div className="mt-3">
            <Button>Survolez-moi</Button>
          </div>
        </figure>
      </div>
      <figure className="rounded-card border border-border bg-surface-1 p-5">
        <figcaption className="mb-3 text-sm font-medium">
          Jauge du feu de risque (le même composant au Trader et au tableau de bord)
        </figcaption>
        <RiskScoreGauge
          light="ORANGE"
          score={70}
          note="Repère à 60 : seuil d'avertissement ; 100 : seuil de blocage."
        />
      </figure>
      <p className="max-w-3xl text-sm text-text-muted">
        Chiffres en Atkinson Hyperlegible Mono, à chasse fixe : une colonne de prix ne tremble pas
        quand un chiffre change, et les décimales s'alignent.
      </p>
    </div>
  );
}
