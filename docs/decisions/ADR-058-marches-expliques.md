# ADR-058 — Marchés expliqués : chaque valeur dit comment on l'obtient, d'où et selon quelle norme

- **Statut :** accepté le 11/11/2026, décisions prises en autonomie (programme de la semaine, lot E).
- **Exigences :** EXT-73 ; renforce EXT-08 (glossaire central), IA-PRD-01, IA-PRD-03, XAI-INT, UI-06, EXT-11, EXT-65.
- **Liens :** [ADR-008](ADR-008-interface-guidee-et-glossaire.md) (glossaire central), [ADR-028](ADR-028-ia-des-marches.md) (IA des marchés), [ADR-055](ADR-055-logos-des-instruments.md), [ADR-057](ADR-057-stress-testing-qui-s-explique.md).

## Contexte

La demande : sur Marchés, tout ce qui est affiché s'explique en un clic, avec sa logique écrite (comment on l'obtient, sur quelles données, d'où elles viennent, selon quelle norme, un petit exemple), détaillé dans le fond et simple à l'écran. En particulier : le régime de marché et les séances inhabituelles (méthode, seuils, normes), le Z-score (d'où il vient, ce qu'il veut dire), la « Tendance prévue par l'IA » (quelle IA, comment elle fonctionne, comment les valeurs sont calculées) et les cinq modèles (construits, entraînés, utilisés). Le lot reprend aussi quatre points laissés par la critique du lot C.

## D1 — Les quatre réponses vivent dans le glossaire central

| Option | Pour | Contre |
|---|---|---|
| **Quatre champs de plus dans `glossary_terms` (méthode, données, source, norme), retenue** | une seule bulle « C'est quoi ? » par terme, déjà posée partout ; une valeur expliquée une fois sert à toutes les pages qui l'affichent | une migration de contenu par lot |
| Un texte par écran | proche de l'écran | les mêmes explications en double, qui finissent par se contredire |

Les champs sont facultatifs : un terme de l'Académie n'en a pas besoin. Un test parcourt le code de Marchés et de la fiche d'un instrument et exige les quatre réponses pour chaque terme utilisé (`market-explanations.test.ts`). Les contenus sont écrits d'après `docs/formules.md` et le code, réglage par réglage (V74, V75).

Une migration déjà appliquée n'est jamais modifiée : une correction passe par la suivante (V76 remplace un exemple qui citait un cours pouvant passer pour celui d'une vraie action, règle d'or 19).

## D2 — Le guide de l'IA est écrit une fois, dans ai-service, à partir des réglages réels

`GET /api/v1/ai/guide` (permission `ai:use`) répond aux quatre questions (quelle IA, que prévoit-elle, comment choisit-elle son modèle, comment les valeurs sont calculées), donne le calcul en quatre étapes, les cinq modèles (construit, entraîné, utilisé, expliqué) et, pour le régime, le z-score et l'Isolation Forest : méthode, seuils, sens, norme, exemple. Chaque chiffre cité est lu dans la constante qui l'applique (`TREND_WINDOW`, `ZSCORE_THRESHOLD`, `XGB_TREES`, `HIDDEN_SIZE`…) : changer un réglage change le guide. Les réglages du XGBoost, écrits en dur dans l'appel, deviennent des constantes pour cela.

À l'écran, deux volets repliés, lus à leur première ouverture : « Comment cette IA prévoit » sous la prévision, « Méthode, seuils et normes » sous les signaux. Simple au premier regard, détaillé pour qui ouvre.

**Exactitude :** la tendance compte quatre modèles appris (ARIMA, XGBoost, XGBoost avec sentiment, LSTM) et une référence naïve ; une première rédaction disait trois, corrigée (V75). Le régime n'a pas de norme officielle : ses seuils sont présentés comme des repères de lecture de Floorlight, pas comme une règle.

## D3 — Une liste et quelques pastilles au lieu du mur des villes

La planète des marchés montrait 71 pastilles de villes (environ 35 rangées sur téléphone). Une liste déroulante native « Choisir une ville » donne toutes les villes, accessibles au clavier et sur mobile ; douze pastilles au plus montrent les villes ouvertes ou en pré-ouverture. Le zoom au défilement est retiré de ce bloc : il le gardait à 92 % tant que son centre n'atteignait pas le milieu de l'écran, et décalait la liste de 55 px par rapport à la page.

## D4 — Le drapeau d'un taux à 10 ans est celui de son État

Le taux à 10 ans des États-Unis et celui de l'Allemagne ne sont pas des instruments du catalogue : ils n'avaient pas d'image et montraient un monogramme « TA ». L'aperçu reprend l'image d'une obligation du même État, qui porte déjà son drapeau (ADR-055) : aucune image nouvelle, aucune licence nouvelle.

## D5 — Un seul écart entre sections, une échelle typographique vérifiée

Accueil : 64 px entre deux sections sur téléphone, 96 px sur grand écran (au lieu de 160 et 224). Les hauteurs réservées contre les sauts de mise en page perdent exactement l'écart retiré et sont remesurées sur la plateforme (`e2e/home.spec.ts`, réseau lent).

**Erreur trouvée :** l'échelle du projet s'arrête à 44 px et efface celle de Tailwind ; `text-5xl` ne produisait donc rien, et les chiffres de Découvrir tombaient à 16 px. Un test exige désormais que chaque taille utilisée existe dans l'échelle (`text-scale.test.ts`).

## D6 — La marge des graphiques suit leurs étiquettes

La marge gauche fixe (64 px) rognait « 18 750,00 » sur le graphique du TUNINDEX. Elle se calcule à partir de l'étiquette la plus longue de l'axe, jamais sous 64 px.
