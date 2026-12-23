# EXT-243 — Tableaux de bord, registre et listes financières

## Relecture à 1 280 × 720

- **Tableaux de bord métiers.** Le formateur et l’analyste trouvent leur volet métier avant le Pouls. Son chargement reste déclenché à l’ouverture. Le Radar passe de quatre à cinq colonnes dans la grille et l’horloge conserve le nombre de places ouvertes avec la frise à la demande.
- **Portefeuilles.** La liste affiche les cinq colonnes de synthèse courantes sans défilement horizontal. Toutes les colonnes restent accessibles, dont la protection et les actions par instrument. Le bas de la courbe passe de 776 à 720 px.
- **Historique.** Les sélecteurs sont lisibles sur une ligne et l’action d’ouverture reste accessible pendant le défilement horizontal. Le registre complet conserve ses colonnes et sa provenance. Le défilement interne passe de 429 à 306 px.
- **Actuariat.** Les actions de modification et d’archivage sont visibles. Le débordement du tableau des produits passe de 67 à 0 px.
- **Stratégies.** Les réglages occupent davantage de largeur et le journal descend sous le résultat à ce format. Le bouton de lancement est intégralement visible et se termine à 683 px.

Les 42 couples vue-taille des sept vues ont été mesurés à 390, 768, 1 280, 1 366, 1 440 et 1 920 px. Aucun débordement horizontal de page. Axe ne signale aucune violation sur ces vues à 1 280 × 720. Le navigateur a ouvert l’horloge, les colonnes de positions et le détail d’une exécution sans action métier. [Mesures avant](mesures-avant.jsonl) · [Mesures après](mesures-apres.jsonl) · [Captures avant](avant/) · [Captures après](apres/)

## Sessions de démonstration

`demo:check` ouvrait une session par compte sans appeler la déconnexion. Les cinq connexions répondent désormais 200 et les cinq déconnexions 204. Le nombre de familles actives reste identique avant et après le contrôle. L’avertissement demeure tant que les douze familles Admin antérieures restent actives. Elles ont été préservées. [Test de régression](session-regression-avant.txt) · [Comptage avant](sessions-avant.txt) · [Comptage après](sessions-apres.txt)

## Visuels

Sept logos ont été ajoutés. Les 861 fichiers précédents sont identiques octet par octet. Le cache contient 868 visuels et 237 instruments gardent un monogramme. L’inventaire de suivi croise les 244 symboles de départ avec les identités et sites du catalogue. Les 240 recherches Commons du deuxième passage ont renvoyé 51 candidats pour 22 instruments. Trois ont été retenus après vérification de l’émetteur et de l’attribution. [Inventaire de suivi](suivi-logos.csv) · [Recherche Commons](recherche-commons.jsonl) · [Premier lot](ajouts-logos.txt) · [Deuxième lot](ajouts-logos-suite.txt)

- Kuaishou 1024. [Émetteur](https://ir.kuaishou.com/node/10036/pdf#page=1) · [Fichier](https://commons.wikimedia.org/wiki/File:Kuaishou_%E8%8B%B1%E6%96%87Logo.jpg)
- ICBC 1398. [Émetteur](https://www.icbc-ltd.com/SiteCollectionDocuments/ICBC/Resources/ICBCLTD/download/2014/E_829013Eng_circular20141208.pdf#page=1) · [Fichier](https://commons.wikimedia.org/wiki/File:ICBC_China_logo.svg)
- SoftBank Corp. 9434. [Émetteur](https://www.softbank.jp/en/corp/aboutus/) · [Fichier](https://commons.wikimedia.org/wiki/File:Softbank_mobile_logo.svg)
- Broadridge BR. [Émetteur](https://www.broadridge.com/about/) · [Fichier](https://commons.wikimedia.org/wiki/File:Broadridge_Financial_Solutions_Logo.svg)
- Sinopharm Group 1099 utilise la marque de sa maison mère. [Émetteur](https://www.sinopharmgroup.com.cn/gykg/qywh/qybs/A006005002Gone1.html) · [Fichier](https://commons.wikimedia.org/wiki/File:Sinopharm_logo.svg)
- Pershing Square Holdings PSH. [Émetteur](https://assets.pershingsquareholdings.com/wp-content/uploads/2026/12/14145953/PSH-Fact-Sheet-November-2026-Website.pdf#page=3) · [Fichier](https://commons.wikimedia.org/wiki/File:Pershing_Square_Holdings_logo.svg)
- Vistra Corp VST. [Émetteur](https://vistracorp.com/about/) · [Fichier](https://commons.wikimedia.org/wiki/File:Vistra_logo.svg)

Les sept visuels se décodent à 96 × 96 dans une session en thème sombre et sur les fiches publiques en thème clair. [Contrôle navigateur](visuels-navigateur.jsonl)

## Validation globale

Le premier passage de 665 cas s’est terminé après plusieurs mises en veille. Il compte 255 réussites, 60 échecs, 341 cas ignorés et 9 non exécutés. La garde de provenance vaut zéro. Un échec de console se reproduit lorsque le WebSocket commence à se fermer avant l’événement de déconnexion STOMP. Les abonnements attendent désormais un transport ouvert. Le test dédié échoue avant correction et passe après. [Résultat du premier passage](e2e-premier-passage.txt) · [Régression avant](socket-avant.txt) · [Contrôle après](socket-apres.txt)

L’image corrigée a passé le contrôle des vingt services et des quatre rôles à 5443, puis la suite intégrale a été relancée sur sa copie isolée. `demo:check` indique « prêt ». Les sessions Admin déjà actives restent signalées. [Parcours localhost](localhost-parcours.txt) · [Capture du Command Center à 1 920 × 1 080](command-center-1920x1080.jpg)

Une mise à jour de ChatGPT a interrompu le deuxième passage à 156 réussites sans échec consigné. Localhost a été rétabli et quatre vues du jury ont été recapturées aux deux tailles. Le passage suivant a été lancé dans un processus indépendant de l’application. [Journal du passage interrompu](e2e-interrompu-mise-a-jour.txt) · [Captures du jury](jury-reprise/)

La preuve du commit intégré à `main` reste ouverte.
