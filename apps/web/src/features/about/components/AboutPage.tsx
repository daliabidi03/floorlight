import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePlatformInfo } from "../hooks/usePlatformInfo";

const ENVIRONMENT_LABELS: Record<string, string> = {
  development: "développement",
  test: "test",
  production: "production",
};

/** Licences des bibliothèques et polices affichées dans l'interface. */
const ATTRIBUTIONS = [
  {
    name: "TradingView Lightweight Charts™",
    licence: "Apache-2.0",
    notice: "Copyright (c) 2025 TradingView, Inc. — https://www.tradingview.com/",
  },
  { name: "Apache ECharts", licence: "Apache-2.0", notice: "The Apache Software Foundation" },
  { name: "Radix UI", licence: "MIT", notice: "WorkOS" },
  { name: "Lucide (icônes)", licence: "ISC", notice: "Lucide Contributors" },
  { name: "Motion (animations)", licence: "MIT", notice: "Motion Division" },
  { name: "d3-geo, topojson-client (carte des places)", licence: "ISC", notice: "Mike Bostock" },
  {
    name: "Natural Earth (terres et villes de la carte, via world-atlas)",
    licence: "Domaine public ; world-atlas : ISC",
    notice: "Made with Natural Earth — https://www.naturalearthdata.com/",
  },
  {
    name: "Bricolage Grotesque, IBM Plex Sans, IBM Plex Mono (polices)",
    licence: "SIL Open Font License 1.1",
    notice: "",
  },
];

function PlatformVersion() {
  const { info, isLoading, hasError, correlationId, retry } = usePlatformInfo();
  if (isLoading) {
    return (
      // Trois lignes, comme la réponse : rien ne bouge quand elle arrive
      <div aria-busy="true" className="flex flex-col gap-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-5 w-56" />
        <Skeleton className="h-5 w-48" />
      </div>
    );
  }
  if (hasError || info === null) {
    return (
      <ErrorState
        message="Le cœur de la plateforme (core-api) ne répond pas. Vérifiez qu'elle est démarrée avec « task up », puis réessayez."
        correlationId={correlationId}
        onRetry={retry}
      />
    );
  }
  return (
    // Lignes de 20 px (leading-5), la hauteur des squelettes qu'elles remplacent
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm leading-5">
      <dt className="text-text-muted">Plateforme</dt>
      <dd>{info.name}</dd>
      <dt className="text-text-muted">Version</dt>
      <dd className="font-numeric">{info.version}</dd>
      <dt className="text-text-muted">Environnement</dt>
      <dd>{ENVIRONMENT_LABELS[info.environment] ?? info.environment}</dd>
    </dl>
  );
}

export function AboutPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10 md:px-6">
      <h1 className="text-2xl">À propos de Floorlight</h1>
      <p className="text-text-muted">
        Floorlight (« la lumière du <i>trading floor</i> ») est un simulateur de salle de marché
        pédagogique, réalisé dans le cadre du Projet Intégré ESPRIT, option Fintech, 2026-2027.
      </p>

      <Card title="Version">
        <PlatformVersion />
      </Card>

      <Card title="Honnêteté des données">
        <p className="text-sm">
          Toute donnée simulée ou synthétique porte un badge « Simulé » ou « Synthétique ». Toute
          source réelle est citée avec son nom, sa date de récupération et sa licence. Aucune
          opération n'engage d'argent réel.
        </p>
      </Card>

      <Card title="Licences et attributions">
        <ul className="flex flex-col gap-3 text-sm">
          {ATTRIBUTIONS.map(({ name, licence, notice }) => (
            <li key={name}>
              <p className="font-medium">{name}</p>
              <p className="text-text-muted">
                Licence {licence}
                {notice !== "" && ` — ${notice}`}
              </p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
