// Export des documents de docs/rapport/ : `task rapport` (tout) ou `task guide` (le guide seul).
//
// 1. Diagrammes Mermaid (diagrammes/*.mmd) rendus en SVG : un diagramme invalide arrête l'export.
// 2. Rapport (rapport-technique.md) et guide de compréhension (guide-comprehension.md) convertis
//    en HTML, puis imprimés en PDF par le Chromium de Playwright ; les liens vers les fichiers du
//    dépôt deviennent des liens GitHub.
// 3. Présentation (presentation.md, Marp) exportée en PDF et en PPTX.
//
// `node exporter.mjs guide` ne refait que les diagrammes et le guide.
//
// Outils gratuits, versions figées, lancés à la demande par npx (pas des dépendances du projet).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const MERMAID_CLI = "@mermaid-js/mermaid-cli@11.12.0";
const MARKED = "marked@15.0.12";
const MARP_CLI = "@marp-team/marp-cli@4.5.1";
const REPOSITORY = "https://github.com/daliabidi03/floorlight/blob/main/";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const requireFromWeb = createRequire(join(root, "apps", "web", "package.json"));
const { chromium } = requireFromWeb("@playwright/test");
const chrome = chromium.executablePath();
const work = mkdtempSync(join(tmpdir(), "floorlight-rapport-"));
const isGuideOnly = process.argv[2] === "guide";

function npx(args, env = {}) {
  execFileSync("npx", ["--yes", ...args], {
    cwd: here,
    stdio: ["ignore", "inherit", "inherit"],
    env: { ...process.env, PUPPETEER_SKIP_DOWNLOAD: "true", ...env },
  });
}

// 1. Diagrammes
const puppeteerConfig = join(work, "puppeteer.json");
writeFileSync(
  puppeteerConfig,
  JSON.stringify({ executablePath: chrome, args: ["--no-sandbox"] }),
);
// Couleurs du thème clair de Floorlight (apps/web/src/styles/tokens.css)
const mermaidConfig = join(work, "mermaid.json");
writeFileSync(
  mermaidConfig,
  JSON.stringify({
    theme: "base",
    themeVariables: {
      fontFamily: "IBM Plex Sans, Helvetica, Arial, sans-serif",
      primaryColor: "#f7f5f0",
      primaryBorderColor: "#b7791f",
      primaryTextColor: "#141821",
      secondaryColor: "#f0ece3",
      tertiaryColor: "#ffffff",
      lineColor: "#5b6474",
      clusterBkg: "#ffffff",
      clusterBorder: "#e3ded3",
      edgeLabelBackground: "#f0ece3",
      actorBkg: "#f7f5f0",
      actorBorder: "#b7791f",
      noteBkgColor: "#f0ece3",
      noteBorderColor: "#e3ded3",
    },
  }),
);
for (const file of readdirSync(join(here, "diagrammes")).filter((name) =>
  name.endsWith(".mmd"),
)) {
  const source = join(here, "diagrammes", file);
  npx([
    MERMAID_CLI,
    "-p",
    puppeteerConfig,
    "-c",
    mermaidConfig,
    "-q",
    "-b",
    "transparent",
    "-i",
    source,
    "-o",
    source.replace(/\.mmd$/, ".svg"),
  ]);
}

// 2. Rapport et guide : Markdown → HTML → PDF

/** Identifiant d'un titre, comme GitHub : le sommaire du Markdown y mène aussi dans le PDF. */
function slug(text) {
  return text
    .replace(/<[^>]+>/g, "")
    .toLowerCase()
    .replace(/&#39;|&amp;|&quot;/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/ /g, "-");
}

/**
 * Un document Markdown de docs/rapport imprimé en PDF A4. `isSectionOnNewPage` ouvre chaque
 * section sur une nouvelle page (rapport) ; le guide, lui, enchaîne ses sections pour rester court.
 */
async function exportDocument({ source, target, title, isSectionOnNewPage }) {
  const fragment = join(work, `${target}.html`);
  npx([MARKED, "--gfm", "-i", join(here, source), "-o", fragment]);
  const body = readFileSync(fragment, "utf8")
    .replace(
      /<h([1-3])>(.*?)<\/h\1>/g,
      (_, level, text) => `<h${level} id="${slug(text)}">${text}</h${level}>`,
    )
    // Un lien vers un fichier du dépôt devient un lien GitHub (le PDF ne contient pas le dépôt)
    .replace(
      /href="\.\.\/\.\.\/([^"#]+)"/g,
      (_, path) => `href="${REPOSITORY}${path}"`,
    )
    .replace(
      /href="\.\.\/([^"#]+)"/g,
      (_, path) => `href="${REPOSITORY}docs/${path}"`,
    )
    .replace(
      /href="((?!https?:|#)[^"#]+\.(md|webm|mjs))"/g,
      (_, path) => `href="${REPOSITORY}docs/rapport/${path}"`,
    );
  const sectionBreak = isSectionOnNewPage
    ? "h2:not(:first-of-type) { break-before: page; }"
    : "";
  const page = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Floorlight — ${title}</title>
<base href="${pathToFileURL(here).href}/">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700&family=IBM+Plex+Mono:wght@400&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  @page { size: A4; margin: 18mm 16mm 20mm; }
  body { font-family: "IBM Plex Sans", sans-serif; font-size: 10pt; line-height: 1.5; color: #141821; }
  h1, h2, h3 { font-family: "Bricolage Grotesque", sans-serif; color: #141821; line-height: 1.2; }
  h1 { font-size: 26pt; margin: 0 0 6pt; }
  h2 { font-size: 16pt; border-left: 5pt solid #b7791f; padding-left: 8pt; margin-top: 22pt; break-after: avoid; }
  ${sectionBreak}
  h3 { font-size: 12pt; margin-top: 14pt; break-after: avoid; }
  a { color: #2f6fd1; text-decoration: none; word-break: break-word; }
  code { font-family: "IBM Plex Mono", monospace; font-size: 8.5pt; background: #f0ece3; padding: 0 3pt; border-radius: 3pt; }
  pre { background: #f0ece3; padding: 8pt; border-radius: 6pt; font-size: 8pt; white-space: pre-wrap; }
  pre code { background: none; padding: 0; }
  table { border-collapse: collapse; width: 100%; margin: 8pt 0; font-size: 8.5pt; break-inside: auto; }
  th, td { border: 0.5pt solid #e3ded3; padding: 3pt 5pt; vertical-align: top; text-align: left; }
  th { background: #f0ece3; }
  tr { break-inside: avoid; }
  img { max-width: 100%; display: block; margin: 8pt auto; border-radius: 4pt; break-inside: avoid; }
  img[src$=".jpg"] { border: 0.5pt solid #e3ded3; max-height: 105mm; }
  blockquote { border-left: 3pt solid #b7791f; margin: 8pt 0; padding: 2pt 10pt; color: #5b6474; }
  hr { display: none; }
</style></head><body>${body}</body></html>`;
  const html = join(work, `${target}-complet.html`);
  writeFileSync(html, page);
  const browser = await chromium.launch();
  const tab = await browser.newPage();
  await tab.goto(pathToFileURL(html).href, { waitUntil: "networkidle" });
  await tab.pdf({
    path: join(here, target),
    format: "A4",
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: `<div style="width:100%;font-size:7pt;color:#5b6474;text-align:center;font-family:sans-serif">Floorlight — ${title} · <span class="pageNumber"></span> / <span class="totalPages"></span></div>`,
    margin: { top: "18mm", bottom: "20mm", left: "16mm", right: "16mm" },
  });
  await browser.close();
}

if (!isGuideOnly) {
  await exportDocument({
    source: "rapport-technique.md",
    target: "rapport-technique.pdf",
    title: "Rapport technique",
    isSectionOnNewPage: true,
  });
}
await exportDocument({
  source: "guide-comprehension.md",
  target: "guide-comprehension.pdf",
  title: "Guide de compréhension",
  isSectionOnNewPage: false,
});
if (isGuideOnly) {
  process.exit(0);
}

// 3. Présentation : PDF et PPTX
for (const format of ["--pdf", "--pptx"]) {
  npx(
    [
      MARP_CLI,
      "presentation.md",
      format,
      "--allow-local-files",
      "-o",
      format === "--pdf" ? "presentation.pdf" : "presentation.pptx",
    ],
    {
      CHROME_PATH: chrome,
    },
  );
}
console.log("Rapport et présentation exportés dans docs/rapport/.");
