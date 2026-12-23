import { ArrowUpRight, BookOpen } from "lucide-react";
import { Link } from "react-router";

import type { DaliAnswerResponse, DaliCitationResponse } from "@/shared/lib/api/generated/core-api";
import { ButtonLink } from "@/shared/ui/ButtonLink";

import { passageTitle, sourceLabel } from "../utils/source-label";

/** La langue de la réponse pour les lecteurs d'écran : la derja s'écrit ici en lettres latines. */
const LANGUAGE_TAGS: Readonly<Record<string, string>> = {
  fr: "fr",
  en: "en",
  derja: "aeb-Latn",
};

function Source({ citation }: { citation: DaliCitationResponse }) {
  return citation.link === "" ? (
    <span>Source : {sourceLabel(citation.source)}</span>
  ) : (
    <Link to={citation.link} className="text-accent-text underline underline-offset-4">
      Source : {sourceLabel(citation.source)}
    </Link>
  );
}

function Related({ items }: { items: DaliCitationResponse[] }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-medium text-text-muted">Voir aussi</p>
      <ul className="flex flex-col gap-1 text-xs">
        {items.map((item) => (
          <li key={item.id}>
            {item.link === "" ? (
              <span className="text-text">
                {passageTitle(item.title)}{" "}
                <span className="text-text-muted">({sourceLabel(item.source)})</span>
              </span>
            ) : (
              <Link to={item.link} className="text-accent-text underline underline-offset-4">
                {passageTitle(item.title)}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface DaliAnswerProps {
  reply: DaliAnswerResponse;
  /** Poser l'une des questions de précision proposées (« C'est quoi « Coût du risque » ? »). */
  onChoose: (question: string) => void;
}

/** Une question de finance générale que le site ne couvre pas : réponse sans source (ADR-078 D3). */
const GENERAL = "GENERAL";

/**
 * Une réponse de Dali (EXT-84, EXT-103, ADR-078) : la réponse courte d'abord, dans la langue du
 * message ; puis le passage cité et sa source, l'écran à ouvrir, les choix d'une question ambiguë.
 * Ce qu'a écrit le modèle de langue le dit toujours, et une réponse générale est marquée comme telle.
 */
export function DaliAnswer({ reply, onChoose }: DaliAnswerProps) {
  const answer = reply.answer;
  const lang = LANGUAGE_TAGS[reply.language] ?? "fr";
  return (
    <div className="flex flex-col gap-2 text-sm">
      {reply.kind === GENERAL && (
        <p className="self-start rounded-full border border-border px-2 py-0.5 text-xs font-medium text-text-muted">
          Réponse générale, sans source du site
        </p>
      )}
      <p lang={lang} className="whitespace-pre-line text-text">
        {reply.message}
      </p>
      {reply.engine === "MODEL" && answer !== null && (
        <p className="text-xs text-text-muted">
          Reformulé par un modèle de langue, à partir de la source citée.
        </p>
      )}
      {reply.engine === "MODEL" && answer === null && reply.kind !== GENERAL && (
        <p className="text-xs text-text-muted">Écrit par un modèle de langue.</p>
      )}
      {reply.options.length > 0 && (
        <ul aria-label="Préciser la question" className="flex flex-wrap gap-2">
          {reply.options.map((option) => (
            <li key={option.label}>
              <button
                type="button"
                onClick={() => {
                  onChoose(option.question);
                }}
                className="min-h-10 rounded-field border border-border px-3 text-left text-sm hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {answer !== null && answer.kind !== "DATA" && (
        <details className="group rounded-field border border-border px-3 py-2">
          <summary className="cursor-pointer text-xs text-text-muted group-open:mb-2">
            Lire le passage : {passageTitle(answer.title)}
          </summary>
          <p className="text-text">{answer.text}</p>
        </details>
      )}
      {answer !== null && (
        <p className="flex items-start gap-2 rounded-field bg-surface-2 px-3 py-2 text-xs text-text-muted">
          <BookOpen size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-info-text" />
          <Source citation={answer} />
        </p>
      )}
      {reply.action !== null && (
        <ButtonLink
          to={reply.action.link}
          variant="secondary"
          size="sm"
          icon={<ArrowUpRight size={16} aria-hidden="true" />}
          className="self-start"
        >
          {reply.action.label}
        </ButtonLink>
      )}
      {reply.related.length > 0 && <Related items={reply.related} />}
    </div>
  );
}
