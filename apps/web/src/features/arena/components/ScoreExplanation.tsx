import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { Formula } from "@/shared/ui/Formula";
import { TermLabel } from "@/shared/ui/TermLabel";

const SCORE_TEX = String.raw`\text{score} = R - \tfrac{1}{2} \times DD_{\max}`;
const SCORE_TEXT = "score = R − ½ × DDmax";

/**
 * L'exemple de la section : deux joueurs inventés pour l'explication, au même rendement. Le calcul
 * est celui de F-ARN-01 (docs/formules.md), en points (score × 100).
 */
const EXAMPLE = [
  { name: "Joueur A", performance: "+10\u00a0%", drawdown: "4\u00a0%", score: "+8,00 pts" },
  { name: "Joueur B", performance: "+10\u00a0%", drawdown: "20\u00a0%", score: "0,00 pt" },
];

/** Le calcul de l'exemple, en toutes lettres (espaces insécables avant « % »). */
const EXAMPLE_CALCULATION =
  "A : 10\u00a0% − ½ × 4\u00a0% = 8\u00a0%, soit 8 points. B : 10\u00a0% − ½ × 20\u00a0% = 0.";

/**
 * Comprendre le calcul du score (F-ARN-01, ADR-026 D2, EXT-239 § 6.6), à part des concours et du
 * classement : la formule telle que core-api l'applique, ses deux termes, pourquoi le risque
 * compte, un exemple présenté comme tel, et le départage des égalités. Un volet replié, comme
 * « Comment apprendre ici » à l'Académie : le premier écran garde les concours (règle n° 1, EXT-241).
 */
export function ScoreExplanation() {
  return (
    <FoldedPanel title="Calcul du score">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-text">
          Chacun part du même capital, aux mêmes dates. Le classement corrige le gain du risque pris
          en chemin.
        </p>
        <Formula tex={SCORE_TEX} plainText={SCORE_TEXT} className="text-base" />
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          <li>
            <TermLabel label="R" code="period-return" /> : le rendement du portefeuille depuis le
            départ.
          </li>
          <li>
            <TermLabel label="DDmax" code="max-drawdown" /> : sa plus forte baisse depuis un plus
            haut. Relevée à l'inscription, chaque heure et à la fin.
          </li>
        </ul>
        <div className="flex flex-col gap-2 text-sm">
          <h3 className="font-medium text-text">Pourquoi le risque compte</h3>
          <p className="text-text-muted">
            Un gain obtenu en frôlant la ruine n'est pas un bon résultat. La moitié de la plus forte
            baisse est retirée du rendement. Cette baisse est relevée à l'inscription, chaque heure
            et à la fin. À rendement égal, celui qui a le moins chuté en chemin passe devant.
          </p>
        </div>
        <figure className="flex flex-col gap-2 rounded-card border border-border bg-surface-2/60 p-3 text-sm">
          <figcaption className="font-medium text-text">
            Exemple inventé pour l'explication : même rendement, scores différents
          </figcaption>
          <table className="w-full text-left">
            <caption className="sr-only">
              Deux joueurs inventés, au même rendement, et leur score
            </caption>
            <thead>
              <tr className="text-text-muted">
                <th scope="col" className="py-1 font-normal">
                  Joueur
                </th>
                <th scope="col" className="py-1 text-right font-normal">
                  R
                </th>
                <th scope="col" className="py-1 text-right font-normal">
                  DDmax
                </th>
                <th scope="col" className="py-1 text-right font-normal">
                  Score
                </th>
              </tr>
            </thead>
            <tbody>
              {EXAMPLE.map((row) => (
                <tr key={row.name} className="border-t border-border">
                  <th scope="row" className="py-1 font-normal text-text">
                    {row.name}
                  </th>
                  <td className="py-1 text-right font-numeric">{row.performance}</td>
                  <td className="py-1 text-right font-numeric">{row.drawdown}</td>
                  <td className="py-1 text-right font-numeric">{row.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-text-muted">{EXAMPLE_CALCULATION}</p>
        </figure>
        <div className="flex flex-col gap-1 text-sm">
          <h3 className="font-medium text-text">En cas d'égalité</h3>
          <p className="text-text-muted">
            Le <TermLabel label="score" code="competition-score" /> s'écrit en points. À score égal,
            le meilleur rendement passe devant, puis l'inscription la plus ancienne.
          </p>
        </div>
      </div>
    </FoldedPanel>
  );
}
