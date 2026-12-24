import { History, Maximize2, SquarePen } from "lucide-react";
import { type SyntheticEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router";

import { classNames } from "@/shared/lib/class-names";
import { Button } from "@/shared/ui/Button";

import { useDaliPanelStore } from "../hooks/dali-panel-store";
import { useDali } from "../hooks/useDali";
import { DaliAnswer } from "./DaliAnswer";
import { DaliConversations } from "./DaliConversations";
import { DaliPendingExchange } from "./DaliPendingExchange";
import { DaliWelcome } from "./DaliWelcome";

const MAX_QUESTION_LENGTH = 300;

const HEADER_BUTTON =
  "inline-flex size-9 items-center justify-center rounded-field text-text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-pressed:bg-surface-2 aria-pressed:text-text";

/**
 * La conversation avec Dali (EXT-84, EXT-116, EXT-151) : dans le panneau de la barre du haut, ou en
 * plein écran sur sa page. Mêmes questions, mêmes réponses vérifiées, même historique.
 */
export function DaliChat({ isFullPage = false }: { isFullPage?: boolean }) {
  const {
    conversationId,
    exchanges,
    ask,
    pending,
    startNew,
    resume,
    isAsking,
    isResuming,
    problem,
  } = useDali();
  const [isListing, setIsListing] = useState(false);
  const [question, setQuestion] = useState("");
  const conversation = useRef<HTMLOListElement>(null);
  // La dernière réponse reste en vue : la conversation descend jusqu'à elle
  useEffect(() => {
    const list = conversation.current;
    if (list !== null && (exchanges.length > 0 || pending !== null)) {
      list.scrollTop = list.scrollHeight;
    }
  }, [exchanges.length, pending]);
  function submit(event: SyntheticEvent) {
    event.preventDefault();
    const asked = question.trim();
    if (asked === "") {
      return;
    }
    ask(asked);
    setQuestion("");
  }
  const setOpen = useDaliPanelStore((state) => state.setOpen);
  return (
    <>
      <header
        className={classNames(
          "flex flex-col gap-1 border-b border-border px-4 py-3",
          isFullPage && "sm:px-6",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-medium">Dali, l&apos;assistant du site</h2>
          <div className="-mr-2 flex">
            <button
              type="button"
              aria-pressed={isListing}
              className={HEADER_BUTTON}
              onClick={() => {
                setIsListing((current) => !current);
              }}
            >
              <History size={18} aria-hidden="true" />
              <span className="sr-only">Mes conversations</span>
            </button>
            <button
              type="button"
              className={HEADER_BUTTON}
              onClick={() => {
                startNew();
                setIsListing(false);
              }}
            >
              <SquarePen size={18} aria-hidden="true" />
              <span className="sr-only">Nouvelle conversation</span>
            </button>
            {!isFullPage && (
              <Link
                to="/dali"
                className={HEADER_BUTTON}
                onClick={() => {
                  setOpen(false);
                }}
              >
                <Maximize2 size={18} aria-hidden="true" />
                <span className="sr-only">Ouvrir Dali en plein écran</span>
              </Link>
            )}
          </div>
        </div>
        {/* En plein écran, l'objectif de la page et « Ce qu'il ne fait jamais » le disent déjà */}
        {!isFullPage && (
          <p className="text-xs text-text-muted">
            Il répond avec les contenus du site, sources citées ; jamais de conseil en
            investissement.
          </p>
        )}
      </header>
      {isListing ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <DaliConversations
            currentId={conversationId}
            onResume={(id) => {
              setIsListing(false);
              void resume(id);
            }}
            onCurrentDeleted={startNew}
          />
        </div>
      ) : (
        <>
          <ol
            ref={conversation}
            aria-busy={isResuming}
            aria-label="La conversation avec Dali"
            aria-live="polite"
            className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4"
          >
            {exchanges.length === 0 && !isResuming && pending === null && (
              <DaliWelcome onAsk={ask} />
            )}
            {exchanges.map((exchange) => (
              <li key={exchange.id} data-dali-exchange="" className="flex flex-col gap-2">
                <p className="self-end rounded-card bg-surface-2 px-3 py-2 text-sm text-text">
                  {exchange.question}
                </p>
                <DaliAnswer reply={exchange.reply} onChoose={ask} />
              </li>
            ))}
            {pending !== null && <DaliPendingExchange pending={pending} />}
          </ol>
          {problem !== null && (
            <p role="alert" className="px-4 pb-2 text-sm text-loss-text">
              {problem}
            </p>
          )}
          <form onSubmit={submit} className="flex gap-2 border-t border-border p-3">
            <label htmlFor="dali-question" className="sr-only">
              Votre question à Dali
            </label>
            <input
              id="dali-question"
              value={question}
              maxLength={MAX_QUESTION_LENGTH}
              onChange={(event) => {
                setQuestion(event.target.value);
              }}
              placeholder="Votre question"
              className={classNames(
                "min-w-0 flex-1 rounded-field border border-field-border bg-surface-1 px-3 text-text",
                isFullPage ? "min-h-12 text-base" : "min-h-10 text-sm",
              )}
            />
            <Button type="submit" disabled={isAsking || isResuming || question.trim() === ""}>
              {isAsking ? "Dali cherche…" : "Demander"}
            </Button>
          </form>
        </>
      )}
    </>
  );
}
