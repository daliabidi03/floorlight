# Audit administrateur et visuels des instruments — 21/12/2026

## Parcours administrateur

Le parcours Chromium avec Admin (démo) a couvert 20 vues, 32 onglets et trois dialogues au relevé initial. Le relevé ciblé a ajouté les dialogues de gestion d’un joueur et d’exclusion d’un jeu IA ainsi que la fiche de progression d’un apprenant. Les interactions se sont limitées à la consultation, aux filtres et à l’ouverture de formulaires. Le parcours de départ ne signale aucune exception JavaScript ni réponse API 5xx. [Inventaire des routes, onglets et dialogues](parcours-administrateur.json) · [Contrôle de la fiche de progression](fiche-apprenant.json)

| Espace | Vues parcourues |
|---|---|
| Pilotage | Tableau de bord, Aperçu par rôle, Statistiques, Supervision, Journal d’audit |
| Comptes et activité | Utilisateurs et rôles, Suivi des joueurs, Annonces, Résultats des simulations |
| Marchés et risque | Données de marché, Paramètres de simulation, Scénarios de marché, Scénarios et seuils |
| IA | Données IA, Modèles IA |
| Formation | Contenus pédagogiques, Nouvelle leçon, édition des moyennes mobiles, édition de la première leçon, Suivi des apprenants, Fiche de progression |

À 1 280 × 720, la supervision remonte au-dessus du pouls sur le tableau de bord administrateur. Dans Statistiques, les ordres et les clients actifs se lisent côte à côte. Les jeux IA mettent l’état, le contenu et la source en tête. Les licences, l’empreinte et les usages restent accessibles dans le volet de provenance. L’aperçu d’un rôle distingue le tableau de bord de la consultation de son menu et de ses droits. Les deux indicateurs des apprenants occupent la largeur de la liste. Les colonnes secondaires du suivi des joueurs restent affichables et exportables.

Le tableau des joueurs passe de 295 px de défilement horizontal à 0 en mode courant à 1 280. Le premier bouton Gérer se termine à 454 px. La table des seuils passe de 84 px à 0. Les sept vues modifiées passent Axe à 1 280. [Mesures initiales et captures](avant-1280/) · [Captures après correction](apres-1280/) · [Contrôles ciblés](controles-cibles.json)

La barre de navigation dépassait de 24 à 37 px à 768 px. L’action d’ordre passe en icône à ce format et conserve son libellé accessible. Les 42 mesures des sept vues corrigées à 390, 768, 1 280, 1 366, 1 440 et 1 920 px ne relèvent aucun débordement horizontal de page. Les espaces ont été vérifiés dans leurs thèmes effectifs, sombre pour l’administration et clair pour les fiches publiques. Huit fiches couvrant actions, devise, obligation, indice et matière première ont servi une image décodable de 96 × 96. [Mesures par vue et images en navigateur](responsive.jsonl)

## Validation de la version en service

TypeScript et ESLint ciblé passent. Les deux lots Vitest comptent 54 et 18 réussites, avec un fichier de tests commun. Les quatre comptes de démonstration se connectent, naviguent et se déconnectent. Le Trader est refusé sur l’administration. Les vingt services, l’API et PostgreSQL sont sains. `demo:check` donne « prêt ». [Déploiement](deploiement.txt) · [Parcours des quatre rôles](localhost-parcours.txt)

Sur KO, les flèches du clavier sélectionnent les onglets avec un focus visible, le logo est décodable et l’accès au cours reste réservé. TUNINDEX affiche le graphique public. Sur l’image de cet audit, Lighthouse mobile donne 81/100 en performance pour une cible de 90, 100/100 en accessibilité et un CLS de 0. Le LCP est de 4,0 s. L’essai de chargement différé a donné le même score et a été retiré. La version suivante atteint 90. [Contrôle navigateur](fiches-publiques.txt) · [Mesures Lighthouse de cet audit](lighthouse-ko-public.json) · [Nouvelle mesure](../metiers-2026-12-22/lighthouse-ko.json)

## Inventaire et provenance

Le catalogue local contient 1 105 instruments. Le cache était vide au premier relevé. L’import existant a restauré 857 visuels et la vérification manuelle en a ajouté quatre. Les 861 images ont été décodées en WebP 96 × 96 et portent toutes une source et une licence. Floorlight sert les images depuis son cache local. [Inventaire au symbole](instruments-et-visuels.csv) · [Contrôle des fichiers](validation-images.txt) · [Architecture et attribution](../../../decisions/ADR-055-logos-des-instruments.md)

| Classe | Instruments | Image | Monogramme |
|---|---:|---:|---:|
| Actions | 956 | 712 | 244 |
| Obligations | 31 | 31 | 0 |
| Devises | 44 | 44 | 0 |
| Indices | 49 | 49 | 0 |
| Matières premières | 25 | 25 | 0 |
| **Total** | **1 105** | **861** | **244** |

L’inventaire ne contient aucune classe ETF ou cryptomonnaie. Les 244 actions sans fichier confirmé gardent le monogramme de l’instrument. Aucune identité de société n’est déduite par ressemblance du nom.

Les ajouts manuels identifient Samsung Electronics, TSMC et Petrobras par leurs marques et le fioul domestique par une photographie de stockage. Les trois marques sont indiquées comme relevant du domaine public sur leurs fiches. La photo recadrée est créditée à High Contrast sous CC BY 3.0 Allemagne. [Samsung](https://commons.wikimedia.org/wiki/File:Samsung_wordmark.svg) · [TSMC](https://commons.wikimedia.org/wiki/File:TSMC_wordmark.svg) · [Petrobras](https://commons.wikimedia.org/wiki/File:Logotipo_da_Petrobras_(vertical).svg) · [Photo du fioul](https://commons.wikimedia.org/wiki/File:Fuel_tank,_KW_Lippendorf.jpg) · [Licence de la photo](https://creativecommons.org/licenses/by/3.0/de/)

## Suite du jury

| Priorité | Reste à faire | Impact | Complexité |
|---|---|---|---|
| Haute | Revoir les autres écarts de proportions de la grille, dont les tableaux de bord métiers et les listes financières | Forte sur projecteur | Moyenne |
| Haute | Vérifier les sources et les droits des 244 actions restantes, notamment les sociétés peu documentées | Forte sur l’identification des actifs | Élevée |
| Moyenne | Étendre le relevé visuel aux erreurs et confirmations métier en base d’essai | Moyenne sur les parcours rares | Moyenne |

La preuve finale demandée sur `main` reste à produire sur le commit intégré. La grille historique reste valable pour les vues préservées. EXT-243 reste ouverte. [Grille du jury](../jury.md)
