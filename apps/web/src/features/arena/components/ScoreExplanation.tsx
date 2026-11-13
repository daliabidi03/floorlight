import { Card } from "@/shared/ui/Card";
import { Formula } from "@/shared/ui/Formula";
import { TermLabel } from "@/shared/ui/TermLabel";

const SCORE_TEX = String.raw`\text{score} = R - \tfrac{1}{2} \times DD_{\max}`;
const SCORE_TEXT = "score = R − ½ × DDmax";

/**
 * Le classement ajusté au risque (F-ARN-01, ADR-026 D2), expliqué une fois pour toute l'Arène :
 * le rendement, moins la moitié de la plus forte baisse depuis un plus haut.
 */
export function ScoreExplanation() {
  return (
    <Card isContent title="Comment se joue le classement" headingLevel={2}>
      <div className="flex flex-col gap-3 text-sm">
        <p>
          Chacun part du même capital, sur les mêmes dates. Le classement ne retient pas seulement
          le gain : il le corrige du risque pris en chemin.
        </p>
        <Formula tex={SCORE_TEX} plainText={SCORE_TEXT} className="text-base" />
        <ul className="flex list-disc flex-col gap-1 pl-5">
          <li>
            <TermLabel label="R" code="period-return" /> : le rendement du portefeuille depuis le
            départ.
          </li>
          <li>
            <TermLabel label="DDmax" code="max-drawdown" /> : sa plus forte baisse depuis un plus
            haut, relevée à l'inscription, chaque heure et à la fin.
          </li>
        </ul>
        <p>
          Le <TermLabel label="score" code="competition-score" /> s'écrit en points : à rendement
          égal, celui qui a le moins chuté en chemin passe devant. En cas d'égalité, le meilleur
          rendement, puis l'inscription la plus ancienne.
        </p>
      </div>
    </Card>
  );
}
