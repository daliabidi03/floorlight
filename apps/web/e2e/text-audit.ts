import type { Page } from "@playwright/test";

/**
 * Règle n° 1 de la demande du 12/11/2026 : peu de texte, jamais serré (EXT-87, ADR-064 D5).
 * L'audit lit la page affichée, texte par texte, et rend chaque écart :
 * - deux textes visibles qui se chevauchent (boîtes englobantes, rognées par leurs conteneurs) ;
 * - un texte coupé : rogné par un conteneur `overflow: hidden | clip`, ou raccourci par des points
 *   de suspension ou un nombre de lignes limité ;
 * - un texte de moins de 12 px ; un texte courant (20 px au plus) qui passe à la ligne avec un
 *   interligne sous 1,4 ;
 * - plus de 120 mots dans le contenu (`main`) au premier écran, hors cellules de tableau et nombres ;
 * - un en-tête incomplet : un titre de 2 à 4 mots, une ligne « à quoi sert cette page » de 12 mots
 *   au plus, 3 actions au plus ;
 * - dans l'application : une phrase de plus de 15 mots, un libellé (bouton, onglet, en-tête de
 *   colonne, étiquette de champ) de plus de 3 mots.
 *
 * Exceptions déclarées dans la page, jamais dans ce fichier :
 * - `data-audit-marquee` : un bandeau qui défile (ses textes sortent du cadre par construction) ;
 * - `data-truncatable` : un texte qui peut être raccourci, son texte entier étant donné par `title`
 *   (nom d'un titre d'actualité dans une liste, par exemple) ;
 * - `data-label-hint` : la précision écrite sous le libellé d'un choix, comptée comme phrase, pas
 *   comme libellé ;
 * - l'accueil n'a pas l'en-tête commun : son ouverture en tient lieu (EXT-86) ;
 * - `data-audit-content` : un contenu pédagogique ou une donnée (texte d'une leçon, question de
 *   quiz, récit d'une crise, nom d'un instrument, citation d'une source) ; les limites de phrases et
 *   de libellés ne s'y appliquent pas, les autres contrôles si (ADR-065 D4).
 */

export interface TextAuditOptions {
  /** Contrôles propres à l'application connectée (phrases et libellés). */
  isApp: boolean;
  /** L'en-tête commun est-il attendu ? (toutes les pages sauf l'accueil) */
  expectsHeader: boolean;
}

export interface TextAuditReport {
  overlaps: string[];
  cutTexts: string[];
  smallTexts: string[];
  tightLines: string[];
  firstScreenWords: number;
  /** Les textes comptés au premier écran, avec leur nombre de mots : pour savoir quoi condenser. */
  firstScreenTexts: string[];
  headerProblems: string[];
  longSentences: string[];
  longLabels: string[];
}

export const FIRST_SCREEN_WORD_BUDGET = 120;

/** S'exécute dans la page : aucune référence extérieure. */
function auditInPage(options: TextAuditOptions): TextAuditReport {
  const MIN_FONT_PX = 12;
  const MIN_LINE_HEIGHT_RATIO = 1.4;
  const BODY_TEXT_MAX_PX = 20;
  const TOLERANCE_PX = 2;
  /** Part de la boîte d'une ligne prise par les marges de la police, en haut comme en bas. */
  const GLYPH_MARGIN_RATIO = 0.2;
  const MAX_SENTENCE_WORDS = 15;
  const MAX_LABEL_WORDS = 3;
  const TITLE_WORDS = { min: 2, max: 4 };
  const MAX_PURPOSE_WORDS = 12;
  const MAX_ACTIONS = 3;

  interface Box {
    left: number;
    top: number;
    right: number;
    bottom: number;
  }

  const describe = (element: Element): string => {
    const text = element.textContent.replace(/\s+/g, " ").trim().slice(0, 60);
    const name = element.tagName.toLowerCase();
    const label = element.getAttribute("aria-label");
    return `${name}${label === null ? "" : `[${label}]`} « ${text} »`;
  };

  const wordsOf = (text: string): string[] =>
    text
      .split(/\s+/)
      .map((word) => word.trim())
      .filter((word) => /\p{L}/u.test(word));

  const intersect = (a: Box, b: Box): Box => ({
    left: Math.max(a.left, b.left),
    top: Math.max(a.top, b.top),
    right: Math.min(a.right, b.right),
    bottom: Math.min(a.bottom, b.bottom),
  });

  const isEmpty = (box: Box): boolean =>
    box.right - box.left <= TOLERANCE_PX || box.bottom - box.top <= TOLERANCE_PX;

  const isHidden = (element: Element): boolean => {
    if (element.closest("[aria-hidden='true'], [hidden], svg, canvas, template") !== null) {
      return true;
    }
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
      return true;
    }
    // Texte réservé aux lecteurs d'écran (sr-only) : rogné à rien par `clip-path: inset(50%)`
    for (let current: Element | null = element; current !== null; current = current.parentElement) {
      if (getComputedStyle(current).clipPath === "inset(50%)") {
        return true;
      }
    }
    const box = element.getBoundingClientRect();
    return box.width <= 1 || box.height <= 1;
  };

  /** Ce qui rogne l'élément : ses ancêtres qui ne laissent pas déborder, et s'ils coupent. */
  const clipOf = (element: Element): { box: Box; isCutting: boolean } => {
    let box: Box = { left: -1e9, top: -1e9, right: 1e9, bottom: 1e9 };
    let isCutting = false;
    let ancestor = element.parentElement;
    while (ancestor !== null && ancestor !== document.documentElement) {
      const style = getComputedStyle(ancestor);
      const clips = [style.overflowX, style.overflowY].some((value) => value !== "visible");
      if (clips) {
        const rect = ancestor.getBoundingClientRect();
        box = intersect(box, rect);
        if (
          [style.overflowX, style.overflowY].some((value) => value === "hidden" || value === "clip")
        ) {
          isCutting = true;
        }
      }
      if (style.position === "fixed") {
        break;
      }
      ancestor = ancestor.parentElement;
    }
    return { box, isCutting };
  };

  interface TextPiece {
    element: Element;
    lines: Box[];
    text: string;
  }

  const pieces: TextPiece[] = [];
  const cutTexts = new Set<string>();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = node.textContent ?? "";
    const element = node.parentElement;
    if (element === null || text.trim() === "" || isHidden(element)) {
      continue;
    }
    if (element.closest("[data-audit-marquee]") !== null) {
      continue;
    }
    const range = document.createRange();
    range.selectNodeContents(node);
    const { box: clip, isCutting } = clipOf(element);
    const lines: Box[] = [];
    for (const rect of Array.from(range.getClientRects())) {
      if (rect.width <= TOLERANCE_PX || rect.height <= TOLERANCE_PX) {
        continue;
      }
      // Le cœur de la ligne, sans les marges hautes et basses de la police : deux lignes serrées
      // dont les lettres ne se touchent pas ne sont pas un chevauchement
      const core: Box = {
        left: rect.left,
        right: rect.right,
        top: rect.top + rect.height * GLYPH_MARGIN_RATIO,
        bottom: rect.bottom - rect.height * GLYPH_MARGIN_RATIO,
      };
      const visible = intersect(core, clip);
      if (isEmpty(visible)) {
        continue;
      }
      const isTruncatable = element.closest("[data-truncatable]") !== null;
      if (
        isCutting &&
        !isTruncatable &&
        (visible.right < core.right - TOLERANCE_PX ||
          visible.left > core.left + TOLERANCE_PX ||
          visible.bottom < core.bottom - TOLERANCE_PX ||
          visible.top > core.top + TOLERANCE_PX)
      ) {
        cutTexts.add(`${describe(element)} rogné par son conteneur`);
      }
      lines.push(visible);
    }
    if (lines.length > 0) {
      pieces.push({ element, lines, text });
    }
  }

  // Points de suspension et nombre de lignes limité : un texte raccourci se voit à sa largeur
  for (const element of Array.from(document.body.querySelectorAll("*"))) {
    if (isHidden(element) || element.closest("[data-truncatable]") !== null) {
      continue;
    }
    const style = getComputedStyle(element);
    const isEllipsis = style.textOverflow === "ellipsis";
    const isClamped = style.webkitLineClamp !== "none" && style.webkitLineClamp !== "";
    if (!isEllipsis && !isClamped) {
      continue;
    }
    const html = element as HTMLElement;
    if (
      html.scrollWidth > html.clientWidth + 1 ||
      (isClamped && html.scrollHeight > html.clientHeight + 1)
    ) {
      cutTexts.add(`${describe(element)} raccourci (${isEllipsis ? "…" : "lignes limitées"})`);
    }
  }

  /**
   * La couche d'un texte : son premier ancêtre collé ou fixe (barre du haut, barre d'action d'un
   * formulaire). Une barre collée passe par-dessus le contenu qui défile, par construction : on ne
   * compare que deux textes d'une même couche.
   */
  const layerOf = (element: Element): Element | null => {
    for (let current: Element | null = element; current !== null; current = current.parentElement) {
      const position = getComputedStyle(current).position;
      if (position === "sticky" || position === "fixed") {
        return current;
      }
    }
    return null;
  };
  const layers = new Map(pieces.map((piece) => [piece, layerOf(piece.element)]));

  const overlaps: string[] = [];
  for (let first = 0; first < pieces.length; first += 1) {
    const a = pieces[first];
    if (a === undefined) {
      continue;
    }
    for (let second = first + 1; second < pieces.length; second += 1) {
      const b = pieces[second];
      if (b === undefined || a.element === b.element || layers.get(a) !== layers.get(b)) {
        continue;
      }
      const touches = a.lines.some((lineA) =>
        b.lines.some((lineB) => !isEmpty(intersect(lineA, lineB))),
      );
      if (touches) {
        overlaps.push(`${describe(a.element)} ⟷ ${describe(b.element)}`);
      }
    }
  }

  const smallTexts = new Set<string>();
  const tightLines = new Set<string>();
  for (const piece of pieces) {
    const style = getComputedStyle(piece.element);
    const fontSize = Number.parseFloat(style.fontSize);
    if (fontSize < MIN_FONT_PX - 0.01) {
      smallTexts.add(`${describe(piece.element)} en ${String(fontSize)} px`);
    }
    const distinctLines = new Set(piece.lines.map((line) => Math.round(line.top))).size;
    if (distinctLines > 1 && fontSize <= BODY_TEXT_MAX_PX) {
      const lineHeight = Number.parseFloat(style.lineHeight);
      const ratio = Number.isNaN(lineHeight) ? 1.2 : lineHeight / fontSize;
      if (ratio < MIN_LINE_HEIGHT_RATIO - 0.01) {
        tightLines.add(`${describe(piece.element)} interligne ${ratio.toFixed(2)}`);
      }
    }
  }

  const main = document.querySelector("main");
  let firstScreenWords = 0;
  const firstScreenTexts: string[] = [];
  for (const piece of pieces) {
    if (!main?.contains(piece.element)) {
      continue;
    }
    if (piece.element.closest("td, [role='cell'], [role='gridcell']") !== null) {
      continue;
    }
    const isOnFirstScreen = piece.lines.some(
      (line) => line.top < window.innerHeight && line.bottom > 0,
    );
    if (isOnFirstScreen) {
      const count = wordsOf(piece.text).length;
      firstScreenWords += count;
      if (count > 0) {
        firstScreenTexts.push(`${String(count)} ${piece.text.trim().slice(0, 50)}`);
      }
    }
  }

  const headerProblems: string[] = [];
  if (options.expectsHeader) {
    const header = document.querySelector("[data-page-header]");
    if (header === null) {
      headerProblems.push("aucun en-tête commun ([data-page-header])");
    } else {
      const title = header.querySelector("h1");
      const titleWords = wordsOf(title?.textContent ?? "").length;
      if (title === null) {
        headerProblems.push("aucun titre de niveau 1 dans l'en-tête");
      } else if (title.hasAttribute("data-entity-title")) {
        // Le nom d'un objet est une donnée : il tient sur deux lignes au plus
        const lineHeight = Number.parseFloat(getComputedStyle(title).lineHeight);
        if (title.getBoundingClientRect().height > 2 * lineHeight + TOLERANCE_PX) {
          headerProblems.push(`nom sur plus de deux lignes : « ${title.textContent} »`);
        }
      } else if (titleWords < TITLE_WORDS.min || titleWords > TITLE_WORDS.max) {
        headerProblems.push(`titre de ${String(titleWords)} mots : « ${title.textContent} »`);
      }
      const purpose = header.querySelector("[data-page-purpose]");
      const purposeWords = wordsOf(purpose?.textContent ?? "").length;
      if (purpose === null || purposeWords === 0 || purposeWords > MAX_PURPOSE_WORDS) {
        headerProblems.push(`ligne « à quoi sert cette page » de ${String(purposeWords)} mots`);
      }
      const actions = header.querySelectorAll("[data-page-actions] > *");
      if (actions.length > MAX_ACTIONS) {
        headerProblems.push(`${String(actions.length)} actions dans l'en-tête`);
      }
    }
  }

  /** Le bloc qui contient ce texte : son premier ancêtre qui n'est pas en ligne. */
  const blockOf = (element: Element): Element => {
    let current: Element = element;
    while (
      current.parentElement !== null &&
      ["inline", "contents"].includes(getComputedStyle(current).display)
    ) {
      current = current.parentElement;
    }
    return current;
  };

  /** Le texte qu'on voit dans un élément : sans ce qui est caché ni réservé au lecteur d'écran. */
  const visibleTextOf = (element: Element): string => {
    const parts: string[] = [];
    const textWalker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = textWalker.nextNode(); node !== null; node = textWalker.nextNode()) {
      const parent = node.parentElement;
      if (parent !== null && !isHidden(parent) && parent.closest("[data-label-hint]") === null) {
        parts.push(node.textContent ?? "");
      }
    }
    return parts.join(" ");
  };

  const longSentences = new Set<string>();
  const longLabels = new Set<string>();
  if (options.isApp && main !== null) {
    for (const piece of pieces) {
      if (
        !main.contains(piece.element) ||
        piece.element.closest("td, [role='cell'], [data-audit-content]") !== null
      ) {
        continue;
      }
      const text = (blockOf(piece.element) as HTMLElement).innerText;
      for (const sentence of text.split(/(?<=[.!?…])\s+|\n+/)) {
        if (wordsOf(sentence).length > MAX_SENTENCE_WORDS) {
          longSentences.add(sentence.replace(/\s+/g, " ").trim().slice(0, 90));
        }
      }
    }
    const labels = main.querySelectorAll("button, [role='tab'], th, label, legend, summary");
    for (const label of Array.from(labels)) {
      // Un libellé qui est, ou contient, une donnée (le nom d'un instrument) n'est pas compté
      if (
        isHidden(label) ||
        label.closest("[data-audit-content]") !== null ||
        label.querySelector("[data-audit-content]") !== null
      ) {
        continue;
      }
      // Le texte visible seul : le nom d'un bouton-icône (« C'est quoi : … ») ou le complément
      // réservé au lecteur d'écran (« Détails » + « de la version 3 ») n'est pas un libellé
      const visible = visibleTextOf(label);
      if (wordsOf(visible).length > MAX_LABEL_WORDS) {
        longLabels.add(describe(label));
      }
    }
  }

  return {
    overlaps,
    cutTexts: [...cutTexts],
    smallTexts: [...smallTexts],
    tightLines: [...tightLines],
    firstScreenWords,
    firstScreenTexts,
    headerProblems,
    longSentences: [...longSentences],
    longLabels: [...longLabels],
  };
}

/** L'audit de la page affichée, défilée tout en haut. */
export async function auditText(page: Page, options: TextAuditOptions): Promise<TextAuditReport> {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  return page.evaluate(auditInPage, options);
}
