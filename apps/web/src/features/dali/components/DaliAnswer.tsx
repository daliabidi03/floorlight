import { Link } from "react-router";

import type { DaliAnswerResponse, DaliCitationResponse } from "@/shared/lib/api/generated/core-api";

function Source({ citation }: { citation: DaliCitationResponse }) {
  return citation.link === "" ? (
    <span>Source : {citation.source}</span>
  ) : (
    <Link to={citation.link} className="text-accent-text underline underline-offset-4">
      Source : {citation.source}
    </Link>
  );
}

/** Une réponse de Dali : le passage qui répond et sa source, ou ce qu'il ne sait pas (EXT-84). */
export function DaliAnswer({ reply }: { reply: DaliAnswerResponse }) {
  const answer = reply.answer;
  if (answer === null) {
    return <p className="text-sm text-text">{reply.message}</p>;
  }
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p className="font-medium text-text">{answer.title}</p>
      <p className="text-text">{answer.text}</p>
      <p className="text-xs text-text-muted">
        <Source citation={answer} />
      </p>
      {reply.related.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium text-text-muted">Voir aussi</p>
          <ul className="flex flex-col gap-1 text-xs">
            {reply.related.map((item) => (
              <li key={`${item.kind}-${item.title}`}>
                {item.link === "" ? (
                  <span className="text-text">
                    {item.title} <span className="text-text-muted">({item.source})</span>
                  </span>
                ) : (
                  <Link to={item.link} className="text-accent-text underline underline-offset-4">
                    {item.title}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
