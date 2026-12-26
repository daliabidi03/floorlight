/** Licences des bibliothèques et polices affichées dans l'interface (ADR-001 : notice TradingView). */
const ATTRIBUTIONS: { name: string; licence: string; notice: string; url?: string }[] = [
  {
    name: "TradingView Lightweight Charts™",
    licence: "Apache-2.0",
    notice: "Copyright (c) 2025 TradingView, Inc.",
    url: "https://www.tradingview.com/",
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
    name: "Atkinson Hyperlegible Next, Atkinson Hyperlegible Mono (polices de l'application)",
    licence: "SIL Open Font License 1.1",
    notice: "",
  },
  {
    name: "Hanken Grotesk (chiffres de tout le site)",
    licence: "SIL Open Font License 1.1",
    notice: "The Hanken Grotesk Project Authors. Réduite aux dix chiffres.",
  },
  {
    name: "Bodoni Moda, Caveat Brush (titres du site, partie publique)",
    licence: "SIL Open Font License 1.1",
    notice:
      "The Bodoni Moda Project Authors ; Google Inc. Caveat Brush réduite aux minuscules utilisées.",
  },
];

/**
 * Licences et mentions des bibliothèques de l'interface (chapitre « Sous le capot ») : la technique
 * vit ici, la page « À propos » parle du projet (B2).
 */
export function LibraryAttributions() {
  return (
    <section aria-labelledby="licences-title" className="rounded-card border border-border p-5">
      <h3 id="licences-title" className="font-semibold">
        Licences et mentions des bibliothèques
      </h3>
      <ul className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        {ATTRIBUTIONS.map(({ name, licence, notice, url }) => (
          <li key={name}>
            <p className="font-medium">{name}</p>
            <p className="text-text-muted">
              Licence {licence}
              {notice !== "" && ` — ${notice}`}
              {url !== undefined && (
                <>
                  {" "}
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="break-all text-accent-text underline"
                  >
                    {url}
                  </a>
                </>
              )}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
