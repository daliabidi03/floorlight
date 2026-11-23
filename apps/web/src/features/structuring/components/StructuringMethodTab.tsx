import { Card } from "@/shared/ui/Card";

interface MethodItem {
  title: string;
  text: string;
  /** Les fiches de docs/formules.md : définition, source, exemple calculé à la main, test. */
  sheets: string[];
}

const ITEMS: MethodItem[] = [
  {
    title: "Risque d'un portefeuille modèle",
    text: "Chaque part devient une position de part × nominal (100 000 de sa devise), au dernier cours ; market-engine en donne le même rapport qu'à un portefeuille : volatilité annuelle, VaR historique à 95 % sur 1 jour, perte maximale.",
    sheets: ["F-RSK-01", "F-RSK-02", "F-RSK-06"],
  },
  {
    title: "Diversification",
    text: "Lignes effectives : le nombre de lignes de même taille qui donnerait la même concentration (1 / indice de Herfindahl-Hirschman). Ratio de diversification : moyenne des volatilités des lignes, pondérée par leur part, rapportée à la volatilité du modèle (1 : aucune diversification).",
    sheets: ["F-RSK-08", "F-RSK-15"],
  },
  {
    title: "Politiques de diversification",
    text: "Des seuils par secteur et par zone, proposés par un analyste et validés par l'administration ; une politique adoptée s'applique avant chaque ordre du portefeuille choisi.",
    sheets: ["F-RSK-16"],
  },
  {
    title: "Produits structurés",
    text: "Black-Scholes sur le vrai cours de l'action, avec sa volatilité historique et un taux continu. Capital garanti : une obligation zéro-coupon et des calls. Reverse convertible : un prêt et un put vendu, qui paie le coupon.",
    sheets: ["F-OPT-01", "F-OPT-03", "F-OPT-05", "F-OPT-06"],
  },
];

/**
 * La méthode de la structuration (EXT-235) : ce que chaque chiffre mesure, et la fiche de
 * docs/formules.md qui en donne la définition, la source, un exemple calculé à la main et le test.
 * Aucune formule n'est recalculée ici.
 */
export function StructuringMethodTab() {
  return (
    <Card isPanel title="Méthode et formules" headingLevel={2}>
      <dl className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {ITEMS.map((item) => (
          <div key={item.title} className="flex flex-col gap-1">
            <dt className="font-medium text-text">{item.title}</dt>
            <dd className="text-sm text-text-muted">{item.text}</dd>
            <dd className="text-xs text-text-muted">
              Fiches de <span className="font-numeric">docs/formules.md</span> :{" "}
              <span className="font-numeric text-text">{item.sheets.join(", ")}</span>
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
