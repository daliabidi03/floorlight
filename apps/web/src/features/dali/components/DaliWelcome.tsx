import { useLocation } from "react-router";

import { Skeleton } from "@/shared/ui/Skeleton";

import { classNames } from "@/shared/lib/class-names";
import { useDaliSuggestions } from "../hooks/useDaliSuggestions";
import { DaliPageReading } from "./DaliPageReading";
import { DaliWriterNotice } from "./DaliWriterNotice";

/**
 * L'accueil du panneau vide (EXT-119) : trois questions sur cette page, puis les langues que Dali
 * comprend et chez qui part une question (AUD-25). Une question choisie part tout de suite.
 */
export function DaliWelcome({ onAsk }: { onAsk: (question: string) => void }) {
  const { questions, writer, isUnavailable } = useDaliSuggestions({ isEnabled: true });
  // En plein écran (EXT-151), il n'y a pas d'autre page : les questions servent à commencer
  const isFullPage = useLocation().pathname === "/dali";
  return (
    <li
      className={classNames(
        "flex flex-col gap-3",
        // En plein écran, pas de panneau dans le panneau (audit de design)
        !isFullPage && "rounded-card border border-border bg-surface-2/40 p-4",
      )}
    >
      <DaliPageReading />
      {!isUnavailable && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-text">
            {isFullPage ? "Pour commencer" : "Sur cette page"}
          </h3>
          {questions === null ? (
            <div aria-busy="true" className="flex flex-col gap-2">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : (
            // Des questions écrites et vérifiées dans core-api : un contenu, comme les réponses d'un
            // quiz, pas un libellé de l'interface (règle 1, ADR-065)
            <ul
              data-audit-content=""
              aria-label="Questions proposées"
              className="flex flex-col gap-2"
            >
              {questions.map((question) => (
                <li key={question}>
                  <button
                    type="button"
                    onClick={() => {
                      onAsk(question);
                    }}
                    className="min-h-9 w-full rounded-field border border-border px-3 py-1.5 text-left text-sm text-text hover:border-accent hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {question}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <p className="text-xs text-text-muted">
        En français, en anglais ou en derja : « kifech n3adi ordre ».
      </p>
      <DaliWriterNotice writer={writer} isUnavailable={isUnavailable} />
    </li>
  );
}
