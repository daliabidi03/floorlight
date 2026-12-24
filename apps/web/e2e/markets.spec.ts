import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, test } from "@playwright/test";

import { analyzeAccessibility, settleAnimations, WCAG_TAGS } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/**
 * Tranche 1 de la Phase 3 sur la plateforme réelle (task up, task seed) : catalogue des
 * instruments, places de cotation, recherche Ctrl+K et fiche actif (TRD-01, OBJ-02, UI-06) ;
 * puis graphiques (UI-07, ANA-01) et indicateurs macroéconomiques (UI-06, tranche 5).
 */
/** Le nombre que dit une option de filtre (« Ouvert maintenant, 1 056 résultats » → 1056). */
async function countIn(option: Locator): Promise<number> {
  const name = (await option.getAttribute("aria-label")) ?? "";
  return Number(/, ([\d\s\u202f]+) résultats?$/.exec(name)?.[1]?.replace(/\D/g, "") ?? "NaN");
}

/** « 1 056 instruments », tel que l'écrit l'écran (espace fine insécable des milliers). */
function instrumentsText(count: number): RegExp {
  const digits = new Intl.NumberFormat("fr-FR").format(count).replace(/\s/g, "\\s");
  return new RegExp(`^${digits} instruments?$`);
}

/** Lignes dessinées au plus par la liste virtuelle : moins de la moitié des 100 reçues. */
const VIRTUAL_ROWS_MAX = 45;

test.describe("marchés sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("le laboratoire de courbe price une obligation sur deux modèles (EXT-06)", async ({
    page,
  }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "trader@floorlight.test");
    await page.goto("/markets/OAT-2036?onglet=fondamentaux");
    await expect(page.getByRole("heading", { name: "Laboratoire de courbe" })).toBeVisible();
    await expect(page.getByText("Prix sur votre courbe")).toBeVisible();
    await page.getByRole("radio", { name: "Vasicek" }).click();
    await expect(page.getByLabel(/^Vitesse a/)).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });

  test("un trader parcourt le catalogue, cherche un actif et ouvre sa fiche", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "trader@floorlight.test");

    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Marchés" })
      .click();
    await expect(page.getByRole("heading", { level: 1, name: "Les marchés" })).toBeVisible();
    // Catalogue de plus de 1 000 instruments (étape D, ADR-016), dont les indices des places du
    // monde (ADR-043) : le filtre de classe dit combien chaque classe en compte ; les indices se
    // suivent sans se négocier
    await expect(page.getByText(/^1\s113 instruments$/)).toBeVisible();
    const classes = page.getByRole("radiogroup", { name: "Classe d'actif" });
    const classNames = [
      /^Toutes, 1\s113 résultats$/,
      // Les huit ETF sont des actions négociables (ADR-113)
      "Actions, 964 résultats",
      "Obligations, 31 résultats",
      "Matières premières, 25 résultats",
      "Devises, 44 résultats",
      "Indices, 49 résultats",
    ];
    await expect(classes.getByRole("radio")).toHaveCount(classNames.length);
    for (const [index, name] of classNames.entries()) {
      await expect(classes.getByRole("radio").nth(index)).toHaveAccessibleName(name);
    }
    // Les autres filtres sont dans la fenêtre « Filtres » (B3, ADR-022 D14)
    // L'écran a deux boutons « Filtres » : celui des instruments et celui des actualités
    const filtersButton = page
      .getByRole("group", { name: "Filtres des instruments" })
      .getByRole("button", { name: /^Filtres/ });
    const filtersDialog = page.getByRole("dialog", { name: "Filtrer les instruments" });
    await filtersButton.click();
    await expect(
      filtersDialog.getByLabel("Place de cotation", { exact: true }).locator("option"),
    ).toHaveCount(53);
    // Les places du monde dont l'indice est importé entrent dans le filtre (EXT-26)
    await expect(
      filtersDialog
        .getByLabel("Place de cotation", { exact: true })
        .locator("option", { hasText: "Australian Securities Exchange" }),
    ).toHaveCount(1);
    await expect(
      filtersDialog.getByLabel("Secteur", { exact: true }).locator("option"),
    ).toHaveCount(12);
    await expect(
      filtersDialog.getByRole("button", { name: /^Voir 1\s113 instruments$/ }),
    ).toBeVisible();
    const axeDialog = await analyzeAccessibility(page);
    expect(axeDialog.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.keyboard.press("Escape");
    const table = page.getByRole("table", { name: "Instruments" });
    await expect(table.getByRole("link", { name: /Coca-Cola/ })).toBeVisible();
    await expect(table.getByText("Euronext Paris").first()).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("marches.png"), fullPage: true });

    // Liste virtuelle : 100 instruments reçus, seules les lignes du cadre et leur marge dessinées
    // (une quarantaine depuis les lignes de 36 px, EXT-242 ; une vingtaine avec celles de 68) ; la
    // page suivante arrive quand la fin approche
    await expect(page.getByText(/^100 affichés sur 1\s113/)).toBeVisible();
    expect(await table.getByRole("row").count()).toBeLessThan(VIRTUAL_ROWS_MAX);
    // La liste défile dans son cadre (EXT-226) : on fait défiler le cadre jusqu'à sa fin
    await table.evaluate((element) => {
      const frame = element.parentElement;
      frame?.scrollTo(0, frame.scrollHeight);
    });
    await expect(page.getByText(/^200 affichés sur 1\s113/)).toBeVisible();
    expect(await table.getByRole("row").count()).toBeLessThan(VIRTUAL_ROWS_MAX);

    // Recherche filtrée par le serveur : sans accents ni majuscules, dans le symbole ou le nom
    await page.getByLabel("Rechercher un instrument").fill("PETROLE");
    await expect(page.getByText("4 instruments", { exact: true })).toBeVisible();
    await expect(table.getByRole("link", { name: /Pétrole brut WTI/ })).toBeVisible();
    await expect(table.getByRole("link", { name: /Pétrole brut Brent/ })).toBeVisible();
    await expect(page).toHaveURL(/\/markets\?q=PETROLE$/);
    // Filtres combinés : une recherche et une classe ; les autres classes gardent leur compte
    await classes.getByRole("radio", { name: /^Matières premières/ }).click();
    await expect(page.getByText("2 instruments", { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/markets\?classe=COMMODITY&q=PETROLE$/);
    await expect(classes.getByRole("radio", { name: /^Actions, 2 résultats$/ })).toBeVisible();
    // Cas vide : une recherche sans résultat est expliquée
    await page.getByLabel("Rechercher un instrument").fill("zzzz");
    await expect(page.getByText("Aucun instrument ne correspond")).toBeVisible();
    await page.getByRole("button", { name: "Tout effacer" }).click();
    await expect(page.getByText(/^1\s113 instruments$/)).toBeVisible();

    // Instruments négociables maintenant, puis en hausse depuis la veille : chaque option dit
    // combien elle en donne, la liste en montre autant ; les pastilles se retirent une à une
    await filtersButton.click();
    const openNow = filtersDialog.getByRole("button", { name: /^Ouvert maintenant, / });
    const openCount = await countIn(openNow);
    await openNow.click();
    await expect(page.getByText(instrumentsText(openCount))).toBeVisible();
    const rising = filtersDialog.getByRole("radio", { name: /^En hausse, / });
    // Les prix bougent sur la plateforme démarrée : des instruments montent depuis la veille
    expect(await countIn(rising)).toBeGreaterThan(0);
    await rising.click();
    await expect(page).toHaveURL(/\/markets\?ouvert=1&variation=hausse$/);
    // Le nombre de hausses change avec les prix : la liste et la pilule disent celui d'une même
    // réponse
    await expect(async () => {
      const risingNow = await countIn(rising);
      await expect(page.getByText(instrumentsText(risingNow))).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 10_000 });
    await filtersDialog.getByRole("button", { name: /^Voir / }).click();
    await expect(page.getByRole("button", { name: "Filtres (2)" })).toBeVisible();
    const chips = page.getByRole("list", { name: "Filtres actifs" });
    await chips.getByRole("button", { name: "Retirer le filtre : En hausse" }).click();
    await expect(page.getByText(instrumentsText(openCount))).toBeVisible();
    await chips.getByRole("button", { name: "Retirer le filtre : Ouvert maintenant" }).click();
    await expect(page.getByText(/^1\s113 instruments$/)).toBeVisible();

    // Ctrl+K depuis n'importe quel écran, puis Entrée
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox", { name: "Rechercher" }).fill("airbus");
    // La recherche est faite par le serveur (ADR-022 D5) : le résultat arrive avant d'être choisi
    await expect(page.getByRole("option", { name: /Airbus · AIR/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/markets\/AIR$/);
    await expect(page.getByRole("heading", { level: 1, name: /Airbus/ })).toBeVisible();
    // Secteur commun (GICS), activité, identifiants et indices, avec leurs sources (ADR-016)
    await page.getByText("Caractéristiques de l’instrument", { exact: true }).click();
    const terms = page.getByRole("region", { name: "Caractéristiques" });
    await expect(terms).toContainText("Industrie");
    await expect(terms.getByText("Aéronautique et défense")).toBeVisible();
    await expect(terms.getByText("NL0000235190")).toBeVisible();
    for (const index of ["CAC 40", "Euro Stoxx 50", "DAX"]) {
      await expect(terms.getByRole("link", { name: index })).toBeVisible();
    }
    await expect(terms.getByRole("link", { name: "Wikidata" })).toBeVisible();
    await page.getByText("Horaires", { exact: true }).click();
    await expect(page.getByRole("list", { name: "Séances de la semaine" })).toContainText(
      "lundi 09:00 → lundi 17:30",
    );
    // Liens officiels (étape 3e) : relations investisseurs et place, avec leur vérification
    await page.getByRole("tab", { name: "Liens officiels" }).click();
    const links = page.getByRole("list", { name: "Liens officiels : Airbus" });
    await expect(links.getByRole("link", { name: /Relations investisseurs/ })).toHaveAttribute(
      "href",
      "https://www.airbus.com/en/investors",
    );
    await expect(links).toContainText(/vérifié le \d{2}\/\d{2}\/\d{4}/);
    await page.screenshot({ path: testInfo.outputPath("fiche-actif.png"), fullPage: true });

    // Les places de cotation dans la barre du haut : les 30 du catalogue et les 41 places du monde
    // dont les horaires sont connus (ADR-043 D2)
    await page.getByRole("button", { name: /\d+\/71 marchés ouverts/ }).click();
    await expect(page.getByText("CME Globex (NYMEX, COMEX)")).toBeVisible();
    await page.keyboard.press("Escape");

    expect(consoleProblems).toEqual([]);

    // Cas d'erreur : un symbole inconnu. Le navigateur journalise lui-même la réponse 404 ; c'est
    // la seule ligne admise, une seule fois (une erreur 4xx n'est jamais redemandée).
    await page.goto("/markets/ZZZ");
    await expect(page.getByText("Instrument introuvable")).toBeVisible();
    expect(consoleProblems).toEqual([
      "error : Failed to load resource: the server responded with a status of 404 ()",
    ]);
  });

  test("un trader suit les indices, les places d'Asie et les calendriers des places", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "trader@floorlight.test");

    // Indices de référence : suivis, jamais négociables (étapes B et D)
    await page.goto("/markets?classe=INDEX");
    // 26 indices du catalogue et 23 indices principaux des places du monde (ADR-043 D3)
    await expect(page.getByText("49 instruments", { exact: true })).toBeVisible();
    const indices = page.getByRole("table", { name: "Instruments" });
    for (const name of ["S&P 500", "Euro Stoxx 50", "TUNINDEX"]) {
      await expect(indices.getByRole("link", { name: new RegExp(name) })).toBeVisible();
    }
    await page.screenshot({ path: testInfo.outputPath("indices.png"), fullPage: true });
    // Depuis la planète (EXT-11), « ?place= » ne garde que les instruments d'une place : ici
    // Londres, une des 9 places ajoutées avec le catalogue élargi
    await page.goto("/markets?place=LSE");
    await page.getByRole("button", { name: "Filtres (1)" }).click();
    await expect(
      page
        .getByRole("dialog", { name: "Filtrer les instruments" })
        .getByLabel("Place de cotation", { exact: true }),
    ).toHaveValue("LSE");
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("table", { name: "Instruments" }).getByText("London Stock Exchange").first(),
    ).toBeVisible();
    await page.goto("/markets?classe=INDEX");
    await indices.getByRole("link", { name: /TUNINDEX/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: /TUNINDEX/ })).toBeVisible();
    await expect(page.getByText("Non négociable", { exact: true })).toBeVisible();
    await page.getByText("Horaires", { exact: true }).click();
    await expect(page.getByText(/Source : Bourse de Tunis, « Jours fériés » 2026/)).toBeVisible();
    // Le prix de départ, un détail du moteur, est dans « Données et provenance » (EXT-242)
    await page.getByRole("tab", { name: "Données et provenance" }).click();
    await expect(
      page.getByText(/Source : Clôture du 02\/10\/2026 \(Tunisie Valeurs/),
    ).toBeVisible();
    const accessibility = await analyzeAccessibility(page);
    expect(accessibility.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    await page.screenshot({ path: testInfo.outputPath("fiche-indice.png"), fullPage: true });

    // Tokyo : deux séances par jour, séparées par la pause de midi
    await page.goto("/markets/7203");
    await expect(page.getByRole("heading", { level: 1, name: /Toyota Motor/ })).toBeVisible();
    await page.getByText("Horaires", { exact: true }).click();
    const sessions = page.getByRole("list", { name: "Séances de la semaine" });
    await expect(sessions).toContainText("lundi 09:00 → lundi 11:30");
    await expect(sessions).toContainText("lundi 12:30 → lundi 15:30");
    await expect(page.getByRole("button", { name: "C'est quoi : Pause de midi ?" })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("fiche-tokyo.png"), fullPage: true });

    // New York : jours fériés et séances écourtées, avec la source du calendrier
    await page.goto("/markets/KO");
    await page.getByText("Horaires", { exact: true }).click();
    await expect(page.getByText(/Source : exchange_calendars .*calendrier XNYS/)).toBeVisible();

    // Une paire avec le dinar : la zone Tunisie est suivie (BCT, INS ; étape 3, ADR-014 D5)
    await page.goto("/markets/USDTND?onglet=fondamentaux");
    await expect(
      page.getByRole("columnheader", { name: "Tunisie (TND)", exact: true }),
    ).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("fiche-usdtnd.png"), fullPage: true });

    // Une zone que Floorlight ne suit pas : dit, aucun écart inventé
    await page.goto("/markets/USDINR?onglet=fondamentaux");
    await expect(
      page.getByText(
        "Floorlight ne suit pas encore le taux directeur ni l'inflation de cette zone : INR.",
      ),
    ).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });

  test("un analyste lit le graphique d'un actif : unités de temps, ligne, zoom, sources", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "analyste@floorlight.test");

    await page.goto("/markets/AIR?onglet=graphique");
    const card = page.getByRole("region", { name: "Cours : Airbus" });
    await expect(card.getByText(/En EUR, une bougie par 1 jour, du /)).toBeVisible();
    // Historique de 5 ans au moins (ANA-03) : réel s'il a été importé, sinon synthétique
    await expect(card.getByText(/Historique réel|Synthétique/).first()).toBeVisible();
    await expect(card.locator("figure canvas").first()).toBeVisible();
    await expect(card.getByRole("list", { name: "Sources des données" })).toBeVisible();
    await expect(card.getByText(/le cours (a progressé|a reculé|n'a pas varié) /)).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("graphique-1j.png"), fullPage: true });

    // Unités longues, calculées à partir des bougies journalières ; puis la ligne et le zoom
    await card.getByRole("radio", { name: "1 semaine" }).click();
    await expect(card.getByText(/En EUR, une bougie par 1 semaine, du /)).toBeVisible();
    await card.getByRole("radio", { name: "Ligne" }).click();
    await expect(card.getByRole("radio", { name: "Ligne" })).toBeChecked();
    await card.getByRole("button", { name: "Zoom arrière" }).click();
    await card.getByRole("button", { name: "Ajuster" }).click();

    // Analyse technique (ANA-01) : indicateurs calculés par le serveur, expliqués
    await card.getByRole("button", { name: /^Indicateurs \(/ }).click();
    await page.getByRole("checkbox", { name: "RSI 14" }).check();
    await page.getByRole("checkbox", { name: "Moyenne mobile 20", exact: true }).check();
    await page.keyboard.press("Escape");
    const legend = card.getByRole("list", { name: "Indicateurs affichés" });
    await expect(legend).toContainText(/RSI 14\s*\d+,\d \((surachat|survente|zone neutre)\)/);
    await expect(legend).toContainText(/Moyenne mobile 20\s*\d/);
    // Définition lue dans le glossaire central de core-api, puis le réglage de ce choix
    await legend.getByRole("button", { name: "C'est quoi : RSI 14 ?" }).click();
    await expect(page.getByText(/Force des hausses face aux baisses/)).toBeVisible();
    await expect(page.getByText(/Ici : calculé sur 14 bougies/)).toBeVisible();
    await page.keyboard.press("Escape");
    const withIndicators = await analyzeAccessibility(page);
    expect(withIndicators.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    await page.screenshot({
      path: testInfo.outputPath("graphique-indicateurs.png"),
      fullPage: true,
    });
    await page.screenshot({
      path: testInfo.outputPath("graphique-1sem-ligne.png"),
      fullPage: true,
    });

    // 1 minute sur le Forex : des bougies si le marché a coté depuis le démarrage du moteur,
    // sinon (week-end) l'explication de l'état vide
    await page.goto("/markets/EURUSD?onglet=graphique");
    const forex = page.getByRole("region", { name: "Cours : Euro / Dollar américain" });
    await forex.getByRole("radio", { name: "1 minute" }).click();
    await expect(
      forex.getByText(
        /En USD, une bougie par 1 minute, du |Aucune bougie pour cette unité de temps/,
      ),
    ).toBeVisible();

    expect(consoleProblems).toEqual([]);
  });

  test("un trader lit les indicateurs macroéconomiques, leur tendance et leurs sources", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "trader@floorlight.test");

    await page.goto("/markets#economie");
    const card = page.getByRole("region", { name: "Indicateurs macroéconomiques" });
    const table = card.getByRole("table", { name: "Derniers chiffres macroéconomiques par zone" });
    // UI-06 : taux directeurs, inflation, chômage et PIB des 6 zones des devises cotées
    for (const zone of ["États-Unis", "Zone euro", "Royaume-Uni", "Japon", "Suisse", "Tunisie"]) {
      const row = table
        .getByRole("row")
        .filter({ has: page.getByRole("rowheader", { name: zone }) });
      await expect(row.getByRole("cell")).toHaveCount(4);
      await expect(row).toContainText(/\d+,\d+\s%/);
    }
    await expect(card.getByText("Statistique officielle")).toBeVisible();
    // Ligne « À retenir » calculée à partir des taux directeurs du dernier mois publié
    // Un mois en cours, lu chaque jour (Fed, BCT), est daté : « En octobre 2026 (au 28/10/2026) »
    await expect(
      card.getByText(
        /^À retenir : En \p{L}+ \d{4}( \(au \d{2}\/\d{2}\/\d{4}\))?, .*taux directeur/u,
      ),
    ).toBeVisible();
    // Source et date de mise à jour de chaque chiffre, derrière leur volet (EXT-134)
    await card.getByRole("button", { name: "Sources et mises à jour" }).click();
    const sources = card.getByRole("list", { name: "Sources des données" });
    await expect(sources).toContainText("Banque des règlements internationaux");
    await expect(sources).toContainText("OCDE");
    await expect(sources).toContainText("Banque centrale européenne");
    await expect(sources).toContainText("Federal Reserve Bank of New York");
    await expect(sources).toContainText("Institut National de la Statistique");
    await expect(sources).toContainText(/récupéré le \d{2}\/\d{2}\/\d{4}/);
    await expect(card.getByText(/^Mises à jour annoncées par les sources : /)).toBeVisible();

    // Calendrier économique officiel (étape 3d) : la prochaine publication à l'heure annoncée est
    // mise en avant, et son compte à rebours avance à la seconde
    const calendar = page.getByRole("region", { name: "Calendrier économique" });
    const upcoming = calendar.getByRole("list", { name: "Prochaines publications" });
    await expect(upcoming.getByRole("listitem").first()).toBeVisible();
    const next = calendar.getByRole("region", { name: "Prochaine publication à l'heure annoncée" });
    const before = await next.textContent();
    await expect(next).not.toHaveText(before ?? "", { timeout: 3_000 });
    await expect(calendar.getByRole("list", { name: "Sources des données" })).toContainText(
      "Eurostat",
    );
    await card.getByRole("button", { name: "C'est quoi : Inflation sur un an ?" }).click();
    await expect(page.getByText(/Hausse des prix à la consommation/)).toBeVisible();
    await page.keyboard.press("Escape");

    const results = await analyzeAccessibility(page);
    expect(results.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await card.screenshot({ path: testInfo.outputPath("indicateurs-macro.png") });
    expect(consoleProblems).toEqual([]);
  });

  test("un formateur lit la fiche fondamentale des 4 classes d'actifs", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    // Compte à part : la limite de débit du gateway est par utilisateur (20 requêtes par seconde,
    // rafale de 80, ADR-005 §9). Six fiches ouvertes en quelques secondes, en même temps que les
    // autres parcours de l'analyste, la dépassaient (constaté : « Trop de requêtes »).
    await signIn(page, "instructeur@floorlight.test");

    // ANA-02 : comptes 2025 publiés à la SEC, ratios au cours du moment
    await page.goto("/markets/KO?onglet=fondamentaux");
    const card = page.getByRole("region", { name: "Analyse fondamentale" });
    const accounts = card.getByRole("table", { name: "Comptes de l'exercice 2025 et de 2024" });
    await expect(accounts.getByRole("row", { name: /Chiffre d'affaires/ })).toContainText(
      /47,94\sMd\sUSD/,
    );
    await expect(accounts.getByRole("row", { name: /Dividende par action/ })).toContainText(
      "versé en 2025",
    );
    await expect(card.getByText("Comptes publiés")).toBeVisible();
    await expect(card.getByText(/^PER/).first()).toBeVisible();
    await expect(card.getByRole("list", { name: "Sources des données" })).toContainText(
      "U.S. Securities and Exchange Commission",
    );
    await card.getByRole("button", { name: "C'est quoi : PER ?" }).click();
    await expect(page.getByText(/Combien d'années de bénéfice actuel/)).toBeVisible();
    await page.keyboard.press("Escape");
    const results = await analyzeAccessibility(page);
    expect(results.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await card.screenshot({ path: testInfo.outputPath("fondamental-action.png") });

    // TotalEnergies publie en USD et cote en EUR : rapport ESEF, BPA converti
    await page.goto("/markets/TTE?onglet=fondamentaux");
    await expect(
      card.getByRole("table", { name: "Comptes de l'exercice 2025 et de 2024" }),
    ).toContainText("proposé au titre de 2025");
    await expect(card.getByRole("list", { name: "Sources des données" })).toContainText(
      "filings.xbrl.org",
    );

    // Toyota dépose un 20-F à la SEC (étape 3, ADR-014) : exercice clos le 31/03/2025, et le
    // rapport suivant, déjà dû, n'a pas encore ses chiffres structurés
    await page.goto("/markets/7203?onglet=fondamentaux");
    await expect(card.getByText("Comptes d'un exercice ancien")).toBeVisible();
    await expect(
      card.getByRole("link", {
        name: "Rapport annuel de l'exercice clos le 31/03/2025, déposé à la SEC",
      }),
    ).toHaveAttribute("href", /^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/1094517\//);

    // Siemens : aucune source structurée, gratuite et vérifiée ; la fiche dit pourquoi
    await page.goto("/markets/SIE?onglet=fondamentaux");
    await expect(card.getByText("Comptes annuels non disponibles")).toBeVisible();
    await expect(card.getByText(/aucun dépôt allemand/)).toBeVisible();

    // Une paire : taux directeur et inflation des deux zones, et leur écart
    await page.goto("/markets/EURUSD?onglet=fondamentaux");
    const zones = card.getByRole("table", { name: "Taux directeur et inflation des deux zones" });
    await expect(zones.getByRole("columnheader", { name: "Zone euro (EUR)" })).toBeVisible();
    await expect(zones.getByRole("row", { name: /Taux directeur/ })).toContainText(/pt/);
    await expect(card.getByText(/^À retenir : /)).toBeVisible();
    await card.screenshot({ path: testInfo.outputPath("fondamental-devises.png") });

    // Une obligation : rendement actuariel et notes de l'État émetteur, avec leur source
    await page.goto("/markets/OAT-2036?onglet=fondamentaux");
    const ratings = card.getByRole("table", {
      name: "Notation de l'État émetteur : France",
    });
    await expect(ratings.getByRole("row", { name: /Moody's/ })).toContainText("Aa3");
    await expect(ratings.getByRole("row", { name: /Moody's/ })).toContainText("Négative");
    await expect(card.getByText(/^Rendement actuariel/)).toBeVisible();
    await card.screenshot({ path: testInfo.outputPath("fondamental-obligation.png") });

    // Une matière première : les facteurs d'offre et de demande, et ce qu'il faut suivre
    await page.goto("/markets/CL?onglet=fondamentaux");
    const factors = card.getByRole("list", {
      name: "Facteurs d'offre et de demande : Pétrole brut WTI",
    });
    await expect(factors.getByRole("listitem")).toHaveCount(4);
    await expect(factors).toContainText("EIA, Weekly Petroleum Status Report");
    await expect(card.getByText("Contenu pédagogique", { exact: true })).toBeVisible();
    // Le dernier chiffre officiel de l'EIA (étape 3) : stocks de brut de la semaine
    await expect(
      card.getByRole("region", { name: /^Dernier chiffre officiel : Stocks commerciaux/ }),
    ).toContainText(/\d+,\d\smillions de barils/);
    const withFactors = await analyzeAccessibility(page);
    expect(withFactors.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    await card.screenshot({ path: testInfo.outputPath("fondamental-matiere-premiere.png") });
    expect(consoleProblems).toEqual([]);
  });

  test("Marchés → fiche actif → actualités : un trader filtre le fil puis lit celui d'une paire", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "trader@floorlight.test");

    await page.goto("/markets#actualites");
    const card = page.getByRole("region", { name: "Actualités financières" });
    await expect(card).toBeVisible();
    // Les titres viennent des flux RSS d'Internet, lus par le conteneur news-feed : la liste,
    // ou, si aucun flux n'a encore répondu, l'état vide expliqué
    const list = card.getByRole("list", { name: /^Actualités financières, / }).first();
    await expect(list.or(card.getByText("Aucune actualité pour l'instant"))).toBeVisible();
    if (await list.isVisible()) {
      const firstLink = list.getByRole("link").first();
      await expect(firstLink).toHaveAttribute("target", "_blank");
      await expect(firstLink).toHaveAttribute("rel", "noopener noreferrer");
      await expect(firstLink).toHaveAttribute("href", /^https?:\/\//);
      await expect(card).toContainText("n'en garde pas le texte");
    }
    await card.screenshot({ path: testInfo.outputPath("actualites.png") });

    // Filtres : 12 éditeurs au moins, en français et en anglais (ADR-011), dans la fenêtre
    // « Filtres » (B3, ADR-022 D14), avec un choix multiple d'instruments
    const filters = card.getByRole("group", { name: "Filtrer les actualités" });
    await filters.getByRole("button", { name: /^Filtres/ }).click();
    const newsDialog = page.getByRole("dialog", { name: "Filtrer les actualités" });
    const sources = newsDialog.getByRole("combobox", { name: "Source" }).locator("option");
    await expect(sources.filter({ hasText: "BBC News" })).toHaveCount(1);
    // « Toutes les sources » et au moins 11 éditeurs (un autre parcours archive un flux un moment)
    expect(await sources.count()).toBeGreaterThanOrEqual(12);
    // La fenêtre ouverte, le fil derrière est caché aux lecteurs d'écran : le bouton du bas dit
    // combien de titres on va voir, le fil se lit une fois la fenêtre fermée
    const seeTitles = newsDialog.getByRole("button", { name: /^(Voir|Aucun résultat)/ });
    await newsDialog.getByRole("combobox", { name: "Langue" }).selectOption("fr");
    await expect(seeTitles).toHaveText(/^(Voir \d+ titres?|Aucun résultat : fermer)$/);
    await newsDialog.getByRole("combobox", { name: "Classe d'actifs" }).selectOption("COMMODITY");
    // Deux instruments choisis par quelques lettres : deux pastilles, retirables
    const instruments = newsDialog.getByRole("combobox", { name: "Instruments" });
    await instruments.fill("petrole");
    await page.keyboard.press("Enter");
    await instruments.fill("or");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(
      newsDialog.getByRole("list", { name: "Instruments : choisis" }).getByRole("listitem"),
    ).toHaveCount(2);
    const axeNews = await analyzeAccessibility(page);
    expect(axeNews.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await seeTitles.click();
    await expect(newsDialog).toBeHidden();
    const frenchOrNone = list
      .getByRole("link")
      .first()
      .or(card.getByText("Aucune actualité ne correspond à ces filtres"));
    await expect(frenchOrNone).toBeVisible();
    if (await list.isVisible()) {
      await expect(list.getByRole("link").first()).toHaveAttribute("lang", "fr");
      await expect(list.getByRole("listitem").first()).toContainText("en français");
    }
    await expect(filters.getByRole("button", { name: "Filtres (3)" })).toBeVisible();
    await filters.getByRole("button", { name: "Tout effacer" }).click();
    await expect(filters.getByRole("button", { name: "Filtres" })).toBeVisible();
    await filters.getByRole("button", { name: "Filtres" }).click();
    await newsDialog.getByRole("combobox", { name: "Langue" }).selectOption("fr");
    await page.keyboard.press("Escape");
    // Recherche dans les titres, sur les 30 derniers jours : des titres, ou l'état vide expliqué
    await filters.getByLabel("Chercher dans les titres").fill("prix");
    await filters.getByRole("radio", { name: "30 derniers jours" }).click();
    await expect(frenchOrNone).toBeVisible();
    await settleAnimations(page);
    const accessibility = await new AxeBuilder({ page })
      .include("#main-content")
      .withTags(WCAG_TAGS)
      .analyze();
    expect(accessibility.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    await card.screenshot({ path: testInfo.outputPath("actualites-filtres.png") });

    // De la liste des marchés à la fiche du dollar face au dinar, puis à ses actualités
    await page.getByRole("tab", { name: "Instruments" }).click();
    await page.getByLabel("Rechercher un instrument").fill("dinar");
    await page
      .getByRole("table", { name: "Instruments" })
      .getByRole("link", { name: /Dollar américain \/ Dinar tunisien/ })
      .click();
    await expect(page).toHaveURL(/\/markets\/USDTND$/);
    await expect(
      page.getByRole("heading", { level: 1, name: /Dollar américain \/ Dinar tunisien/ }),
    ).toBeVisible();
    await page.getByRole("tab", { name: "Actualités et sentiment" }).click();
    const pairNews = page.getByRole("region", {
      name: "Actualités : Dollar américain / Dinar tunisien",
    });
    // La provenance du fil est derrière ⓘ, à côté du titre de la carte (EXT-87)
    await pairNews
      .getByRole("button", { name: "C'est quoi : Actualités : Dollar américain / Dinar tunisien" })
      .click();
    await expect(page.getByRole("dialog")).toContainText("pour le dinar, l'actualité tunisienne");
    await page.keyboard.press("Escape");
    await expect(
      pairNews
        .getByRole("list", { name: /^Actualités : Dollar américain \/ Dinar tunisien, / })
        .first()
        .or(pairNews.getByText("Aucune actualité pour l'instant")),
    ).toBeVisible();
    await pairNews.screenshot({ path: testInfo.outputPath("fiche-actualites.png") });
    expect(consoleProblems).toEqual([]);
  });

  test("la fiche ouvre ses huit onglets, d'un instrument réel et d'un instrument simulé (EXT-230)", async ({
    page,
  }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "trader@floorlight.test");
    const tabs = [
      ["Aperçu", "apercu"],
      ["Graphique", "graphique"],
      ["Technique", "technique"],
      ["Fondamentaux", "fondamentaux"],
      ["Actualités et sentiment", "actualites"],
      ["Prédiction IA", "prediction"],
      ["Données et provenance", "donnees"],
      ["Liens officiels", "liens"],
    ] as const;
    // KO : cours réels différés et comptes publiés ; SIAME : Bourse de Tunis, toujours simulée
    for (const symbol of ["KO", "SIAME"]) {
      await page.goto(`/markets/${symbol}`);
      const bar = page.getByRole("tablist", { name: "Parties de la fiche" });
      await expect(bar.getByRole("tab")).toHaveCount(tabs.length);
      // L'Aperçu : le graphique, les chiffres de la séance et la cotation, côte à côte
      await expect(page.getByRole("region", { name: /^Cours : / })).toBeVisible();
      await expect(page.getByRole("region", { name: "Cotation", exact: true })).toBeVisible();
      for (const [label, value] of tabs) {
        await bar.getByRole("tab", { name: label }).click();
        // L'Aperçu est l'onglet par défaut : l'adresse ne le nomme pas
        await expect(page).toHaveURL(
          new RegExp(
            value === "apercu" ? `/markets/${symbol}$` : `/markets/${symbol}\\?onglet=${value}$`,
          ),
        );
        await expect(page.getByRole("tabpanel")).toBeVisible();
        await expect(page.getByRole("heading", { level: 1, name: "Erreur" })).toHaveCount(0);
      }
      // « Trader » reste à portée dans la barre collée, avec l'instrument
      await expect(page.getByRole("link", { name: `Trader ${symbol}` })).toBeVisible();
    }
    expect(consoleProblems).toEqual([]);
  });

  test("les écrans des marchés respectent WCAG 2.2 AA selon axe-core", async ({ page }) => {
    await signIn(page, "analyste@floorlight.test");

    const screens = [
      { path: "/markets", content: page.getByRole("table", { name: "Instruments" }) },
      {
        path: "/markets/UST-2035",
        content: page.getByRole("heading", { level: 2, name: "Caractéristiques" }),
      },
    ];
    for (const { path, content } of screens) {
      await page.goto(path);
      if (path === "/markets/UST-2035") {
        await page.getByText("Caractéristiques de l’instrument", { exact: true }).click();
      }
      await expect(content).toBeVisible();
      const results = await analyzeAccessibility(page);
      expect(
        results.violations.map(({ id, help, nodes }) => ({ id, help, nodes: nodes.length })),
        path,
      ).toEqual([]);
    }

    // Bandeau des cotations (WCAG 2.5.8) : les cotations qui défilent passent sous le bouton
    // pause ; il doit rester entier quelle que soit leur position. Le défilement est figé à
    // plusieurs positions, dont celle (30 px) où un lien le recouvrait avant la correction.
    const track = page.getByRole("region", { name: "Bandeau des cotations" }).locator(".w-max");
    for (const offset of [0, 30, 60, 100]) {
      await track.evaluate((element, shift) => {
        element.style.animation = "none";
        element.style.transform = `translateX(-${String(shift)}px)`;
      }, offset);
      await settleAnimations(page);
      const results = await new AxeBuilder({ page }).withRules(["target-size"]).analyze();
      expect(results.violations, `décalage de ${String(offset)} px`).toEqual([]);
    }
  });
});

test.describe("fiche à onglets et tri du catalogue (EXT-22, EXT-23)", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("trie tout le catalogue, garde le tri dans l'adresse et la fiche ouvre ses onglets", async ({
    page,
  }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "trader@floorlight.test");
    await page.goto("/markets");

    await page.getByRole("button", { name: /^Variation : trier par ordre décroissant/ }).click();
    await expect(page).toHaveURL(/tri=variation&ordre=desc/);
    await expect(page.getByRole("columnheader", { name: /Variation/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );

    await page.goto("/markets/KO?onglet=technique");
    await expect(page.getByRole("tab", { name: "Technique" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("region", { name: "Lecture des indicateurs" })).toContainText(
      "RSI 14",
    );

    await page.getByRole("tab", { name: "Liens officiels" }).click();
    await expect(page).toHaveURL(/onglet=liens/);
    await expect(page.getByRole("heading", { name: "Liens officiels" })).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });
});
