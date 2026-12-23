# EXT-243 — Marchés, Mes analyses et accès public

## Lecture à 1 280 × 720

| Vue | Défaut reproduit | Correction |
|---|---|---|
| Marchés | Les six choix de classe occupaient deux rangées. | Ils tiennent sur une seule rangée avec leurs compteurs. Le panneau de veille adapte la disposition du nom, du prix, de la source et de la variation à sa largeur. |
| Mes analyses | Les trois filtres coupaient leur texte. Après exclusion de l’analyse ouverte, le volet pouvait garder son ancien aperçu. | La recherche occupe sa rangée, les trois filtres ont la largeur nécessaire et l’aperçu suit la liste. Sans résultat, le volet présente son état vide. |

Le test unitaire ajouté reproduit l’aperçu périmé avant le correctif. Dans Chromium, les contrôles ciblés exercent la sélection d’une classe, l’ouverture du dialogue Filtres et sa fermeture au clavier, ainsi que l’absence d’aperçu après une recherche sans résultat. [Régression reproduite](regression-avant.txt) · [Captures avant](avant/) · [Captures après](apres/)

Les douze mesures à six tailles ne montrent aucun débordement de page. À 1 280 × 720, la première ligne du catalogue se termine à 600 px et la première analyse à 715 px. Axe ne signale aucune violation sur les deux vues à ce format. [Mesures avant](mesures-avant.jsonl) · [Mesures après](mesures-apres.jsonl)

## Fiche publique KO sur mobile

La route attend le statut de session pour charger une seule version de l’écran. La version publique charge le graphique uniquement si les conditions du cours autorisent son affichage et que les données sont disponibles. KO garde son avis de cours réservé et ne charge aucun module de graphique. TUNINDEX continue d’afficher sa courbe publique.

Sur l’image déployée, Lighthouse passe de 81 à 90 en performance et de 4,0 à 3,1 s au LCP, avec une accessibilité de 100 et un CLS de 0. Le JavaScript transféré passe de 514 à 337 ko. Le catalogue, le registre des places et la place Nasdaq ont également été vérifiés en mode public. Le registre et Nasdaq ont été contrôlés en mode connecté. [Contrôle des fiches](fiches-publiques.txt) · [Mesures Lighthouse](lighthouse-ko.json)

## Déploiement

Les six fichiers Vitest du lot donnent 121 réussites. Les deux fichiers touchés par les derniers ajustements sont rejoués avec 52 réussites. TypeScript et ESLint ciblé passent. La plateforme est en service avec 20 conteneurs sains et les quatre comptes vérifiés. `demo:check` donne « prêt » et signale que le compte Admin de démonstration a une liste de sessions longue. [Déploiement](deploiement.txt) · [Parcours des quatre comptes](localhost-parcours.txt)

## Périmètre

Les preuves globales antérieures restent liées à l’image testée. Le seuil du jury sur l’ensemble des vues et la preuve sur le commit intégré à `main` restent ouverts.
