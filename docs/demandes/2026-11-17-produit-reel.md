# Demande de l'utilisateur du 17/11/2026 : un vrai produit (EXT-131 à EXT-160)

> Enregistrée mot pour mot. Découpage en lots, branches et suivi : section « Découpage » à la fin, et [`docs/matrice-tracabilite.md`](../matrice-tracabilite.md) (EXT-131 à EXT-160).

```text
MISSION EXT-131 → EXT-160 — Un vrai produit : moins de texte, Risk Lab de niveau professionnel, diversification et structuration, tout guidé et transparent

Tu travailles en senior engineer ET en senior product designer, en autonomie complète, SANS T'ARRÊTER, quoi qu'il arrive, jusqu'à ce que tout soit fini, vérifié, fusionné et en ligne. Ne me pose aucune question : quand un choix est ambigu, prends la décision la plus professionnelle et la plus honnête, écris-la dans un ADR ou dans le rapport, et continue. Si une étape est bloquée, passe à la suivante qui n'en dépend pas et reviens à l'étape bloquée toutes les 10 minutes.

Enregistre d'abord cette demande mot pour mot dans docs/demandes/2026-11-17-produit-reel.md, puis découpe-la en lots (une branche et une PR par lot), avec la matrice de traçabilité à jour.

══════ PRINCIPE DE DESIGN, POUR TOUT LE SITE ══════
L'objectif : quand on ouvre le site, on doit croire à un vrai produit utilisé par des professionnels (niveau Bloomberg, TradingView, Revolut, Linear), et dire « waouh ».
- AVANT de concevoir quoi que ce soit, lis et applique les skills de design installés : `frontend-design` et tous les autres skills de design présents (~/.claude/skills, skills du projet, et ~/.taste-skill s'il contient un skill). Cite dans l'ADR de design ceux que tu as utilisés.
- Le tableau de bord a BEAUCOUP trop de texte. Règle : les données d'abord (chiffres, graphiques, cartes, tableaux), le texte ensuite. Au plus une phrase visible par bloc ; toute explication plus longue passe derrière un « ? », une bulle, un panneau « Comprendre » repliable ou la visite guidée. Supprime les paragraphes, les répétitions et les phrases évidentes, écran par écran. Mesure-le : nombre de mots visibles par écran avant/après, dans le rapport.
- Cohérence : une seule grille, une seule échelle typographique, une seule famille d'icônes, des états vides utiles, des squelettes de chargement, aucun débordement de 320 px à 1 920 px, contrastes AA, focus clavier, Lighthouse ≥ 90 et accessibilité 100.

══════ LOT A — Visible tout de suite (EXT-131 → EXT-134) ══════
1. Accueil : retire la section « Quatre profils, une seule salle » (composant, tests, images publiques). Le reste de l'accueil ne change pas.
2. Barre du haut, refaite plus pro : heure et état des marchés regroupés en une seule pastille compacte (clic → détail des places ouvertes et du mode des données), « Passer un ordre » en bouton principal, Dali, notifications, compte avec avatar. Le compteur de notifications : « 9+ » au plus, et vérifie pourquoi le compte admin en a 87 non lues (bruit de démo ou de tests ? nettoie les notifications de test, garde les vraies). Rien d'écrasé sur mobile.
3. Icônes de la barre latérale : remplace-les par une famille d'icônes professionnelle, sobre et cohérente (licence libre et gratuite, par ex. Lucide ou Phosphor), un seul style, même taille, même épaisseur, actif/survol clairs. Aucune image décorative.
4. Passe « moins de texte » sur tout le tableau de bord, comme décrit ci-dessus.

══════ LOT B — RISK LAB, LA PARTIE LA PLUS IMPORTANTE (EXT-135 → EXT-142) ══════
Objectif : un Risk Lab qu'un superviseur bancaire trouverait sérieux, et que n'importe qui comprend grâce au guidage.
1. Niveaux de sévérité : chaque scénario existe en « Faible », « Modéré » et « Sévère » (sur le modèle baseline / adverse / severely adverse de la Fed et de l'EBA), avec les chocs de chaque niveau affichés en clair et leur justification. Sélecteur de sévérité dans le lancement et comparaison des trois niveaux côte à côte dans le résultat.
2. Banques internationales, données RÉELLES uniquement : ajoute des banques internationales à partir de résultats publics officiels, par banque (par exemple le stress test européen de l'EBA et les résultats DFAST de la Réserve fédérale). Télécharge les fichiers officiels, vérifie la licence et les conditions de réutilisation (si elles l'interdisent, n'inclus pas la source et écris pourquoi), garde la date de récupération, le lien exact et les critères de sélection des banques. Badges d'honnêteté comme partout ; jamais une banque inventée présentée comme réelle.
3. Transparence totale, sur la page même (pas seulement dans les docs) :
   - « D'où viennent les données » : chaque source, son lien officiel, sa date, sa licence, ce qu'on en prend et ce qu'on calcule ;
   - « Comment on arrive au résultat » : les étapes du calcul, de la donnée brute au verdict, avec les formules et un exemple chiffré ;
   - « Pourquoi ces banques, ces seuils, ces chocs » : les critères de sélection et leur source (BCT, Bâle III, EBA, Fed) ;
   - un parcours guidé pas à pas (stepper) pour quelqu'un qui n'y connaît rien.
4. Stress tests visibles par le trader : une vue en lecture seule « Stress tests publiés » (résultats publiés par un analyste, sans les réglages ni le lancement), avec la même transparence. Nouvelle permission si nécessaire, documentée dans un ADR, matrice des rôles et tests de rôles mis à jour.
5. Ce qu'un pro attend, à ajouter et à bien faire :
   - stress test inversé : quel choc fait passer chaque banque sous 10 % ;
   - analyse de sensibilité (graphique en tornade) : quelle variable pèse le plus ;
   - liquidité : LCR et NSFR sous stress quand les données publiques le permettent ;
   - risque de crédit : PD et pertes attendues liées au scénario (modèle de Vasicek), expliqués simplement ;
   - scénario climatique à partir des scénarios publics NGFS, si leur licence le permet ;
   - comparaison d'une banque à ses pairs ;
   - rapport PDF complet par étude.
   Priorise selon la valeur et la solidité des données ; ce qui ne peut pas être fait honnêtement va dans « reste à faire », avec la raison.
6. Actuariat, même exigence : un parcours guidé qui montre comment on obtient chaque résultat (données → modèle → prime → marges → provisions → ruine), avec la source des données, les formules, un exemple chiffré et le « pourquoi » de chaque choix. Moins de texte visible, plus de « Comprendre » repliables.

══════ LOT C — DIVERSIFICATION ET STRUCTURATION (EXT-143 → EXT-146) ══════
1. Trader : une vraie diversification du portefeuille, visible et contrôlée.
   - Carte « Diversification » : répartition par instrument, classe d'actifs, secteur, zone géographique et devise ; nombre effectif de lignes (inverse de l'indice HHI) ; ratio de diversification ; corrélations principales.
   - Règles de diversification appliquées avant chaque ordre (le feu de risque existe déjà : étends-le aux secteurs, zones et devises), avec un message clair quand un ordre concentre trop (ex. tout le portefeuille sur un seul instrument).
2. Analyste : un module « Structuration » (nom et périmètre à fixer dans un ADR), par exemple :
   - construire des portefeuilles modèles (allocation par classe, secteur, zone), mesurer leur risque et leur diversification, les comparer, les publier ;
   - définir des politiques de diversification (limites) que l'administration valide et que le trader peut adopter ;
   - produits structurés simples (capital garanti, reverse convertible), valorisés par Black-Scholes, avec la décomposition obligation + options expliquée pas à pas.
   Le trader voit les portefeuilles modèles et politiques publiés et peut s'en inspirer (jamais d'ordre passé à sa place). Permissions, matrice des rôles et tests de rôles mis à jour.

══════ LOT D — HISTORIQUE, AGENT IA, DALI (EXT-147 → EXT-151) ══════
1. Export CSV de l'Historique des transactions, très détaillé et directement exploitable : date et heure (avec fuseau), portefeuille, identifiant de l'ordre, instrument (symbole, nom, ISIN, classe, place, devise), sens, type, validité, quantité, prix limite ou stop, prix exécuté, nature du prix (badge), taux de change, montant en devise de l'instrument et du portefeuille, fourchette, glissement, frais, coût total, P&L réalisé, position et liquidités après l'opération, feu de risque au moment de l'ordre, origine (manuel, stratégie, agent, recommandation). Compatible Excel français (séparateur « ; », UTF-8 avec BOM), avec un dictionnaire des colonnes et une ligne de totaux. Testé.
2. Agent de trading IA, plus pro et transparent : une « fiche du modèle » (méthode, données et période, découpage entraînement/test, récompense, coûts), la courbe de l'agent face à l'achat conservé et à la stratégie simple, les métriques (rendement, Sharpe, perte max, nombre de transactions), le journal des décisions expliquées, et les limites écrites clairement. Moins de texte, plus de visuels.
3. Dali, beaucoup mieux et mis en valeur :
   - corrige les causes d'échec de la mesure du 17/11 (5 « je ne sais pas », 5 réponses personnelles au lieu de définitions, 14 mauvaises sources, la derja) ;
   - Dali explique chaque page : « Comment lire cette page ? » répond avec les étapes et les sources de la page ouverte ;
   - mise en valeur : une page Dali plein écran, des suggestions par page, l'historique, une présentation claire de ce qu'il sait faire ;
   - vérifie par le rejeu sans quota, puis une seule mesure réelle, la nuit.
   Jamais de conseil en investissement, aucune donnée personnelle envoyée au fournisseur.

══════ LOT E — SALLE DES JEUX ET ARÈNE (EXT-152 → EXT-156) ══════
1. Salle des jeux :
   - avant chaque partie, un briefing clair : le contexte (ce qui s'est passé, ou le mécanisme si c'est fictif), l'objectif, les règles, la perte autorisée, ce qu'il faut surveiller ; on sait ce qu'on va vivre avant de commencer ;
   - des parties plus longues et plus prenantes (une vraie séance, par exemple 15 à 30 minutes au choix, avec plus de séances jouées, d'événements et de décisions), sans casser les niveaux existants ;
   - débriefing final plus riche (ce qui s'est passé, tes décisions, ce qu'un pro aurait fait).
2. Arène, réelle et professionnelle : calendrier des concours, règles claires, classement en direct, statistiques de performance de chaque participant (rendement, perte max, Sharpe, nombre d'ordres), historique des concours passés, badges, données de marché réelles pendant le concours, garde-fous anti-triche. Le formateur crée et anime.

══════ LOT F — FIN (EXT-157 → EXT-160) ══════
- Guide utilisateur, guide de compréhension, matrice des rôles, ADR et journal à jour.
- Captures de chaque écran retravaillé (bureau et téléphone) dans docs/rapport/captures/produit-reel/, avant/après.
- Rapport final docs/rapport/rapport-ext131-160.md : ce qui a changé par écran, mots visibles avant/après, sources de données ajoutées (lien, date, licence, critères), tests, Lighthouse, décisions prises seul, reste à faire.

══════ VÉRIFICATION ══════
- Chaque lot : tests unitaires et d'intégration, tests de rôles (menu exact, 403, IDOR si nouvelle donnée personnelle), Vitest, parcours de l'interface, `task check` complet, vérification locale ADR-032 (la CI GitHub n'a plus de minutes).
- Série réelle complète (`task test:e2e:stack`) la nuit, entre 1 h et 7 h, sur la machine calme.
- Lighthouse sur l'accueil et les tableaux de bord des 4 rôles, et sur chaque écran retravaillé, en mobile.

══════ MISE EN LIGNE ══════
- M. Trabelsi peut regarder le site à tout moment : chaque lot vert est mis en ligne conteneur par conteneur, santé vérifiée, avec une étiquette de retour posée sur l'image en service avant chaque changement ; si un conteneur ne repart pas, retour immédiat.
- Une PR par lot, fusion seulement quand tout est vert.

══════ RÈGLES QUE TU NE CASSES JAMAIS ══════
- Données : aucune donnée présentée comme réelle si elle ne l'est pas ; chaque source avec lien officiel, date et licence ; si la licence interdit, on n'utilise pas.
- 0 € : aucun service ni outil payant ; dépôt privé ; 3 sous-agents au maximum.
- Clés et mots de passe : seulement dans .env, jamais affichés, jamais commités.
- Disque : `docker builder prune -f` et `df -k /` avant chaque construction ; 15 Go libres avant une famille (10 Go pour le web seul) ; ai-service et ai-jobs dans deux familles séparées ; arrêt propre sous 6 Go.
- Tu peux supprimer seulement : le cache de construction, apps/web/test-results, apps/web/playwright-report, les caches uv et npm, et les étiquettes de retour plus anciennes que les deux derniers lots fusionnés (jamais `latest`, jamais l'image en service, jamais l'étiquette de retour du lot en cours).
- Interdits : `docker volume prune`, `docker system prune`, `docker image prune -a`, réduire la limite disque de Docker, « Clean/Purge data » ou « Reset » de Docker Desktop, toucher aux volumes ou aux données d'autres projets (MyTrainia, ~/Library/Android, ~/.gradle, ~/Library/Application Support/Claude).
- Charge : si elle dépasse 10, attends 15 minutes au plus puis continue ; une seule série lourde à la fois ; ne lance jamais MyTrainia.
- Dali et l'IA : jamais de conseil en investissement.
```

## Découpage

Un lot = une branche partie de `main` = une PR, fusionnée seulement après `task check` et la série réelle verts en local (ADR-032), puis mise en ligne conteneur par conteneur avec une étiquette de retour posée sur l'image en service.

| Lot | Branche | Exigences | Contenu |
|---|---|---|---|
| A | `feature/EXT-131-visible-tout-de-suite` | EXT-131 à EXT-134 | accueil sans « Quatre profils » · barre du haut (pastille marchés, « 9+ », notifications de test) · icônes de la barre latérale · moins de texte au tableau de bord |
| B | `feature/EXT-135-risk-lab-professionnel` | EXT-135 à EXT-142 | sévérités · banques internationales réelles · transparence et parcours guidé · stress tests publiés pour le trader · inversé, tornade, liquidité, crédit (Vasicek), climat, pairs, PDF · actuariat guidé |
| C | `feature/EXT-143-diversification-structuration` | EXT-143 à EXT-146 | carte Diversification · règles avant l'ordre · module de structuration (analyste) · vue publiée pour le trader |
| D | `feature/EXT-147-historique-agent-dali` | EXT-147 à EXT-151 | export CSV détaillé · fiche de l'agent IA · Dali (causes d'échec, « Comment lire cette page ? », page plein écran) |
| E | `feature/EXT-152-jeux-et-arene` | EXT-152 à EXT-156 | briefing, séances longues, débriefing · Arène professionnelle |
| F | `docs/EXT-157-fin` | EXT-157 à EXT-160 | guides, matrice, captures avant/après, rapport final |

Numérotation détaillée des exigences : voir la matrice de traçabilité.
