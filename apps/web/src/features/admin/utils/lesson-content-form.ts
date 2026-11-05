import { z } from "zod";

import type {
  BlockRequestKind,
  DiagramKindResponseType,
  DiagramRequestType,
  LessonDetailResponse,
  LessonEntryResponseStatus,
  LessonFields,
} from "@/shared/lib/api/generated/core-api";

/** L'adresse de l'éditeur d'une leçon. */
export function lessonEditorPath(slug: string): string {
  return `/admin/learning-content/lessons/${slug}`;
}

export const STATUS_LABELS: Record<LessonEntryResponseStatus, string> = {
  DRAFT: "Brouillon",
  PUBLISHED: "Publiée",
  ARCHIVED: "Archivée",
};

export const LEVEL_LABELS = {
  BEGINNER: "Débutant",
  INTERMEDIATE: "Intermédiaire",
  ADVANCED: "Avancé",
} as const;

export const BLOCK_KIND_LABELS: Record<BlockRequestKind, string> = {
  PARAGRAPH: "Paragraphe",
  BULLETS: "Liste à puces",
  EXAMPLE: "Exemple chiffré",
  KEY_POINT: "À retenir",
};

/** Le nom de chaque schéma interactif (ADR-023 D4, F-EDU) : un nouveau schéma sans nom ne compile pas. */
const DIAGRAM_VARIANT_LABELS: Record<string, string> = {
  BUY: "Achat",
  SELL: "Vente",
  CALL: "Option d'achat (call)",
  PUT: "Option de vente (put)",
  COVERED_CALL: "Achat couvert (covered call)",
  STRADDLE: "Straddle",
  BULL_CALL_SPREAD: "Écart haussier (bull call spread)",
};

/** Nom français d'une variante de schéma ; une variante encore inconnue reste lisible telle quelle. */
export function diagramVariantLabel(variant: string): string {
  return DIAGRAM_VARIANT_LABELS[variant] ?? variant;
}

export const DIAGRAM_LABELS: Record<DiagramKindResponseType, string> = {
  ORDER_BOOK: "Carnet d'ordres",
  TOTAL_RETURN: "Rendement total d'une action",
  BOND_PRICE: "Prix d'une obligation",
  COMMODITY_CONTRACT: "Contrat sur matière première",
  FX_CONVERSION: "Conversion de devises",
  BID_ASK_SPREAD: "Fourchette achat-vente",
  ORDER_TYPES: "Types d'ordres",
  POSITION_PNL: "Gain ou perte d'une position",
  VOLATILITY_RANGE: "Fourchette de volatilité",
  PROTECTIONS: "Stop-loss et take-profit",
  DIVERSIFICATION: "Diversification de deux actifs",
  TRADING_COSTS: "Coûts d'un ordre",
  CANDLESTICK: "Bougie japonaise",
  MOVING_AVERAGE: "Moyennes mobiles",
  RSI_GAUGE: "Jauge du RSI",
  VALUE_AT_RISK: "Value at Risk",
  SHARPE_RATIO: "Ratio de Sharpe",
  COST_DRAG: "Effet des frais sur le rendement",
  OPTION_PAYOFF: "Gain d'une option",
  STRATEGY_PAYOFF: "Gain d'une stratégie d'options",
  HEDGE: "Couverture",
};

/** Un bloc : son texte (paragraphe, « À retenir », titre d'un exemple) et ses lignes (liste, étapes). */
const blockSchema = z.object({
  kind: z.enum(["PARAGRAPH", "BULLETS", "EXAMPLE", "KEY_POINT"]),
  text: z.string(),
  itemsText: z.string(),
});

const sectionSchema = z.object({
  heading: z.string().trim().min(1, "Intertitre attendu"),
  blocks: z.array(blockSchema).min(1, "Au moins un bloc"),
});

/**
 * Le formulaire d'une leçon (ADM-03, ADR-027 D1) : les listes s'écrivent une ligne par élément ;
 * le serveur vérifie tout le reste avec le domaine et explique un refus.
 */
export const lessonFormSchema = z.object({
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]),
  title: z.string().trim().min(1, "Titre attendu").max(90, "90 caractères au plus"),
  summary: z.string().trim().min(1, "Résumé attendu").max(240, "240 caractères au plus"),
  durationMinutes: z.number().int().min(1, "De 1 à 15 minutes").max(15, "De 1 à 15 minutes"),
  skillsText: z.string().trim().min(1, "Au moins une compétence"),
  glossaryCodes: z.array(z.string()).min(1, "Au moins un mot du glossaire"),
  sections: z.array(sectionSchema).min(1, "Au moins une section"),
  diagram: z.object({
    type: z.string().min(1, "Choisissez un schéma"),
    variant: z.string(),
    currency: z.string(),
    caption: z.string().trim().min(1, "Légende attendue"),
    parameters: z.record(z.string(), z.string()),
    seriesText: z.string(),
  }),
  simulatorLabel: z.string().trim().min(1, "Libellé attendu"),
  simulatorPath: z.string().trim().min(1, "Écran attendu"),
});

export type LessonFormValues = z.infer<typeof lessonFormSchema>;

/** Les lignes non vides d'un texte : une compétence, un élément de liste, une étape par ligne. */
export function lines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/** « 99,5 » ou « 99.5 » → 99.5 ; un nombre illisible est envoyé tel quel pour que le serveur l'explique. */
export function decimal(text: string): number {
  return Number(text.trim().replace(",", "."));
}

export const EMPTY_LESSON: LessonFormValues = {
  level: "BEGINNER",
  title: "",
  summary: "",
  durationMinutes: 5,
  skillsText: "",
  glossaryCodes: [],
  sections: [{ heading: "", blocks: [{ kind: "PARAGRAPH", text: "", itemsText: "" }] }],
  diagram: { type: "", variant: "", currency: "", caption: "", parameters: {}, seriesText: "" },
  simulatorLabel: "Essayer dans le simulateur",
  simulatorPath: "/trade",
};

export function toFormValues(lesson: LessonDetailResponse): LessonFormValues {
  return {
    level: lesson.level,
    title: lesson.title,
    summary: lesson.summary,
    durationMinutes: lesson.durationMinutes,
    skillsText: lesson.skills.join("\n"),
    glossaryCodes: lesson.glossaryCodes,
    sections: lesson.sections.map((section) => ({
      heading: section.heading,
      blocks: section.blocks.map((block) => ({
        kind: block.kind,
        text: block.text ?? "",
        itemsText: block.items.join("\n"),
      })),
    })),
    diagram: {
      type: lesson.diagram.type,
      variant: lesson.diagram.variant ?? "",
      currency: lesson.diagram.currency ?? "",
      caption: lesson.diagram.caption,
      parameters: Object.fromEntries(
        Object.entries(lesson.diagram.parameters).map(([name, value]) => [name, String(value)]),
      ),
      seriesText: lesson.diagram.series.map(String).join("\n"),
    },
    simulatorLabel: lesson.simulatorLink.label,
    simulatorPath: lesson.simulatorLink.path,
  };
}

/** Les valeurs du formulaire, dans la forme que le serveur vérifie (LessonFields). */
export function toLessonFields(values: LessonFormValues, parameterNames: string[]): LessonFields {
  return {
    title: values.title.trim(),
    summary: values.summary.trim(),
    durationMinutes: values.durationMinutes,
    skills: lines(values.skillsText),
    glossaryCodes: values.glossaryCodes,
    sections: values.sections.map((section) => ({
      heading: section.heading.trim(),
      blocks: section.blocks.map((block) => {
        const hasText = block.kind !== "BULLETS";
        const hasItems = block.kind === "BULLETS" || block.kind === "EXAMPLE";
        return {
          kind: block.kind,
          ...(hasText ? { text: block.text.trim() } : {}),
          items: hasItems ? lines(block.itemsText) : [],
        };
      }),
    })),
    diagram: {
      type: values.diagram.type as DiagramRequestType,
      ...(values.diagram.variant === "" ? {} : { variant: values.diagram.variant }),
      ...(values.diagram.currency.trim() === ""
        ? {}
        : { currency: values.diagram.currency.trim().toUpperCase() }),
      caption: values.diagram.caption.trim(),
      // Seules les valeurs attendues par le schéma choisi : un changement de schéma n'en garde pas d'autres
      parameters: Object.fromEntries(
        parameterNames.map((name) => [name, decimal(values.diagram.parameters[name] ?? "")]),
      ),
      series: lines(values.diagram.seriesText).map(decimal),
    },
    simulatorLink: { label: values.simulatorLabel.trim(), path: values.simulatorPath.trim() },
  };
}
